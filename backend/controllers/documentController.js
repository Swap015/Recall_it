import mongoose from "mongoose";
import DocumentChunk from "../models/DocumentChunk.js";
import { processPdfDocument } from "../services/documentService.js";
import Document from "../models/Document.js";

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
