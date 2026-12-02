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

export const uploadDocument = async (req, res) => {
  try {
    // Get authenticated user's ID
    const userId = req.user.userId;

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
    console.error("Document upload error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to process PDF.",
    });
  }
};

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
    console.error("Get documents error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch documents.",
    });
  }
};

export const getDocumentById = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { documentId } = req.params;

    // Check whether the ID is valid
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
    console.error("Get document error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch document.",
    });
  }
};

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
          console.error("PDF file deletion failed:", error);
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: "Document deleted successfully.",
    });
  } catch (error) {
    console.error("Delete document error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete document.",
    });
  }
};

export const searchUserDocuments = async (req, res) => {
  try {
    const userId = req.user.userId;
    const query = req.query.q?.trim();

    if (!query) {
      return res.status(400).json({
        success: false,
        message: "Please provide a search query.",
      });
    }

    if (query.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Search query is too long.",
      });
    }

    const requestedLimit = Number(req.query.limit) || 5;
    const limit = Math.min(Math.max(requestedLimit, 1), 20);

    const results = await searchDocuments(query, userId, limit);

    return res.status(200).json({
      success: true,
      query,
      totalResults: results.length,
      results,
    });
  } catch (error) {
    console.error("Document search error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to search documents.",
    });
  }
};

export const askDocumentQuestion = async (req, res) => {
  try {
    const userId = req.user.userId;
    const question = req.body.question?.trim();
    const { videoRecordId } = req.body;
    let { conversationId } = req.body;

    // Validate question
    if (!question) {
      return res.status(400).json({
        success: false,
        message: "Please enter a question.",
      });
    }

    if (videoRecordId) {
      if (!mongoose.isValidObjectId(videoRecordId)) {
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

    if (question.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Question is too long.",
      });
    }

    // 1. Find existing conversation or create a new one
    let conversation;

    if (conversationId) {
      if (!mongoose.isValidObjectId(conversationId)) {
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

    // 2. Get previous messages BEFORE saving the current question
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

    // 6. Give the conversation a title based on its first question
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
    console.error("RAG chatbot error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate an answer.",
    });
  }
};
