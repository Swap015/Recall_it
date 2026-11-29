import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import uploadPdf from "../middleware/uploadPdf.js";
import validatePdf from "../middleware/validatePdf.js";

import {
    getDocumentById,
  getUserDocuments,
  uploadDocument,
} from "../controllers/documentController.js";

const router = express.Router();

// Upload and process a PDF
router.post(
  "/upload",
  authMiddleware,
  uploadPdf.single("pdf"),
  validatePdf,
  uploadDocument,
);

router.get("/", authMiddleware, getUserDocuments);
router.get("/:documentId", authMiddleware, getDocumentById);

export default router;
