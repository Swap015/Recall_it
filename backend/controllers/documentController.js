import mongoose from "mongoose";
import DocumentChunk from "../models/DocumentChunk.js";
import { processPdfDocument } from "../services/documentService.js";
import Document from "../models/Document.js";
import { unlink } from "node:fs/promises";
import { deleteDocumentVectors } from "../services/documentVectorService.js";

import { generateRagAnswer } from "../services/ragService.js";
import { searchDocuments } from "../services/documentSearchService.js";
import Conversation from "../models/Conversation.js";
import ChatMessage from "../models/ChatMessage.js";
import YouTubeVideo from "../models/YouTubeVideo.js";

// ==========================================
// ERROR LOGGING
// ==========================================

const logError = (label, error) => {
  console.error(label, {
    name: error.name,
    code: error.code,
    ...(process.env.NODE_ENV !== "production" && {
      message: error.message,
    }),
  });
};

// ==========================================
// UPLOAD DOCUMENT
// ==========================================

export const uploadDocument = async (req, res) => {
  try {
    const userId = req.user.userId;

    // Validate uploaded file
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a PDF file.",
      });
    }

    // Process uploaded PDF
    const result = await processPdfDocument(req.file, userId);

    return res.status(201).json({
      success: true,
      message: "PDF uploaded and processed successfully.",

      document: {
        id: result.document._id,
        title: result.document.title,
        originalFileName: result.document.originalFileName,
        sourceType: result.document.sourceType,
        totalPages: result.document.totalPages,
        status: result.document.status,
      },

      totalChunks: result.chunks.length,
      totalVectors: result.totalVectors,
    });
  } catch (error) {
    logError("Document upload error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to process PDF.",
    });
  }
};

// ==========================================
// GET USER DOCUMENTS
// ==========================================

export const getUserDocuments = async (req, res) => {
  try {
    const userId = req.user.userId;

    const documents = await Document.find({ userId })
      .sort({ createdAt: -1 })
      .select("-filePath");

    return res.status(200).json({
      success: true,
      totalDocuments: documents.length,
      documents,
    });
  } catch (error) {
    logError("Get documents error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch documents.",
    });
  }
};

// ==========================================
// GET DOCUMENT BY ID
// ==========================================

export const getDocumentById = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { documentId } = req.params;

    // Validate document ID
    if (!mongoose.isValidObjectId(documentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID.",
      });
    }

    // Find document belonging to the logged-in user
    const document = await Document.findOne({
      _id: documentId,
      userId,
    }).select("-filePath");

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    // Get all chunks belonging to this document and user
    const chunks = await DocumentChunk.find({
      documentId,
      userId,
    })
      .sort({ chunkIndex: 1 })
      .select("text chunkIndex pageNumber");

    return res.status(200).json({
      success: true,
      document,
      totalChunks: chunks.length,
      chunks,
    });
  } catch (error) {
    logError("Get document error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch document.",
    });
  }
};

// ==========================================
// DELETE DOCUMENT
// ==========================================

export const deleteDocument = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { documentId } = req.params;

    if (!mongoose.isValidObjectId(documentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID.",
      });
    }

    const document = await Document.findOne({
      _id: documentId,
      userId,
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    const chunks = await DocumentChunk.find({
      documentId,
      userId,
    });

    // Delete vectors from Qdrant
    await deleteDocumentVectors(chunks);

    // Delete chunks from MongoDB
    await DocumentChunk.deleteMany({
      documentId,
      userId,
    });

    // Delete document from MongoDB
    await Document.deleteOne({
      _id: documentId,
      userId,
    });

    // Delete original PDF from local storage
    if (document.filePath) {
      try {
        await unlink(document.filePath);
      } catch (error) {
        if (error.code !== "ENOENT") {
          logError("PDF file deletion failed:", error);
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: "Document deleted successfully.",
    });
  } catch (error) {
    logError("Delete document error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete document.",
    });
  }
};

// ==========================================
// SEARCH USER DOCUMENTS
// ==========================================

export const searchUserDocuments = async (req, res) => {
  try {
    const userId = req.user.userId;

    // Validate query type
    if (typeof req.query.q !== "string" || !req.query.q.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a search query.",
      });
    }

    const query = req.query.q.trim();

    if (query.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Search query is too long.",
      });
    }

    // Validate search limit
    const requestedLimit =
      req.query.limit === undefined ? 5 : Number(req.query.limit);

    if (
      (req.query.limit !== undefined && typeof req.query.limit !== "string") ||
      !Number.isInteger(requestedLimit) ||
      requestedLimit < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Search limit must be a positive integer.",
      });
    }

    const limit = Math.min(requestedLimit, 20);

    const results = await searchDocuments(query, userId, limit);

    return res.status(200).json({
      success: true,
      query,
      totalResults: results.length,
      results,
    });
  } catch (error) {
    logError("Document search error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to search documents.",
    });
  }
};

// ==========================================
// ASK DOCUMENT QUESTION / RAG CHAT
// ==========================================

export const askDocumentQuestion = async (req, res) => {
  try {
    const userId = req.user.userId;

    const { question: rawQuestion, videoRecordId } = req.body ?? {};

    let { conversationId } = req.body ?? {};

    // Validate question
    if (typeof rawQuestion !== "string" || !rawQuestion.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a question.",
      });
    }

    const question = rawQuestion.trim();

    if (question.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Question is too long.",
      });
    }

    // Validate selected YouTube video
    if (videoRecordId) {
      if (
        typeof videoRecordId !== "string" ||
        !mongoose.isValidObjectId(videoRecordId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid YouTube video ID.",
        });
      }

      const video = await YouTubeVideo.findOne({
        _id: videoRecordId,
        userId,
        status: "completed",
      }).select("_id");

      if (!video) {
        return res.status(404).json({
          success: false,
          message: "YouTube video not found.",
        });
      }
    }

    // 1. Find existing conversation or create a new one
    let conversation;

    if (conversationId) {
      if (
        typeof conversationId !== "string" ||
        !mongoose.isValidObjectId(conversationId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid conversation ID.",
        });
      }

      conversation = await Conversation.findOne({
        _id: conversationId,
        userId,
      });

      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: "Conversation not found.",
        });
      }
    } else {
      conversation = await Conversation.create({
        userId,
        title: "New chat",
      });

      conversationId = conversation._id;
    }

    // 2. Get previous messages BEFORE saving current question
    const history = await ChatMessage.find({
      conversationId,
      userId,
    })
      .sort({ createdAt: -1, _id: -1 })
      .limit(10)
      .select("role content")
      .lean();

    history.reverse();

    // 3. Save current user message
    await ChatMessage.create({
      conversationId,
      userId,
      role: "user",
      content: question,
    });

    // 4. Generate RAG answer using previous conversation
    const result = await generateRagAnswer(question, userId, history, {
      videoRecordId: videoRecordId || null,
    });

    // 5. Save assistant response and its sources
    await ChatMessage.create({
      conversationId,
      userId,
      role: "assistant",
      content: result.answer,
      sources: result.sources,
    });

    // 6. Generate conversation title
    if (conversation.title === "New chat") {
      conversation.title =
        question.length > 50 ? question.slice(0, 47) + "..." : question;
    }

    conversation.updatedAt = new Date();
    await conversation.save();

    // 7. Return response to frontend
    return res.status(200).json({
      success: true,
      conversationId: conversation._id,
      question,
      answer: result.answer,
      sources: result.sources,
      answerMode: result.answerMode,
      hasSources: result.hasSources,
    });
  } catch (error) {
    logError("RAG chatbot error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate an answer.",
    });
  }
};

export const askDocumentQuestionStream = async (req, res) => {
  const controller = new AbortController();
  const { signal } = controller;
  const abort = () => controller.abort();
  res.once("close", abort);
  const send = (data) => {
    signal.throwIfAborted();
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };
  let heartbeat;
  try {
    const userId = req.user.userId;

    const { question: rawQuestion, videoRecordId } = req.body ?? {};

    let { conversationId } = req.body ?? {};

    // Validate question
    if (typeof rawQuestion !== "string" || !rawQuestion.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a question.",
      });
    }

    const question = rawQuestion.trim();

    if (question.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Question is too long.",
      });
    }

    // Validate selected YouTube video
    if (videoRecordId) {
      if (
        typeof videoRecordId !== "string" ||
        !mongoose.isValidObjectId(videoRecordId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid YouTube video ID.",
        });
      }

      const video = await YouTubeVideo.findOne({
        _id: videoRecordId,
        userId,
        status: "completed",
      }).select("_id");

      if (!video) {
        return res.status(404).json({
          success: false,
          message: "YouTube video not found.",
        });
      }
    }

    // 1. Find existing conversation or create a new one
    let conversation;

    if (conversationId) {
      if (
        typeof conversationId !== "string" ||
        !mongoose.isValidObjectId(conversationId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid conversation ID.",
        });
      }

      conversation = await Conversation.findOne({
        _id: conversationId,
        userId,
      });

      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: "Conversation not found.",
        });
      }
    }

    const history = conversation
      ? await ChatMessage.find({
          conversationId: conversation._id,
          userId,
        })
          .sort({ createdAt: -1, _id: -1 })
          .limit(10)
          .select("role content")
          .lean()
      : [];
    history.reverse();
    signal.throwIfAborted();
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();
    heartbeat = setInterval(() => {
      if (!signal.aborted && !res.writableEnded) res.write(": heartbeat\n\n");
    }, 15000);
    const result = await generateRagAnswer(question, userId, history, {
      videoRecordId: videoRecordId || null,
      signal,
      onStatus: (message) => send({ type: "status", message }),
      onChunk: (content) => send({ type: "chunk", content }),
    });
    signal.throwIfAborted();
    // Commit both messages only after generation succeeds.
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        signal.throwIfAborted();
        if (!conversationId) {
          [conversation] = await Conversation.create(
            [{ userId, title: "New chat" }],
            { session },
          );
        } else {
          conversation = await Conversation.findOne({
            _id: conversationId,
            userId,
          }).session(session);
          if (!conversation) throw new Error("Conversation no longer exists.");
        }
        await ChatMessage.insertMany(
          [
            {
              conversationId: conversation._id,
              userId,
              role: "user",
              content: question,
            },
            {
              conversationId: conversation._id,
              userId,
              role: "assistant",
              content: result.answer,
              sources: result.sources,
            },
          ],
          { session },
        );
        if (conversation.title === "New chat") {
          conversation.title =
            question.length > 50 ? question.slice(0, 47) + "..." : question;
        }
        conversation.updatedAt = new Date();
        await conversation.save({ session });
        signal.throwIfAborted();
      });
    } finally {
      await session.endSession();
    }
    send({ type: "done", conversationId: conversation._id, ...result });
    res.end();
  } catch (error) {
    if (signal.aborted) return;
    logError("RAG streaming error:", error);
    if (!res.headersSent)
      return res
        .status(500)
        .json({ success: false, message: "Failed to generate an answer." });
    send({ type: "error", message: "Failed to generate or save the answer." });
    res.end();
  } finally {
    clearInterval(heartbeat);
    res.removeListener("close", abort);
  }
};
