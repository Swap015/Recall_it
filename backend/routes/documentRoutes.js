import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import uploadPdf from "../middleware/uploadPdf.js";
import validatePdf from "../middleware/validatePdf.js";
import {
  askDocumentQuestion,
  askDocumentQuestionStream,
  deleteDocument,
  getDocumentById,
  getUserDocuments,
  searchUserDocuments,
  uploadDocument,
} from "../controllers/documentController.js";

const router = express.Router();

router.post(
  "/upload",
  authMiddleware,
  uploadPdf.single("pdf"),
  validatePdf,
  uploadDocument,
);

router.get("/", authMiddleware, getUserDocuments);
router.get("/search", authMiddleware, searchUserDocuments);
router.get("/:documentId", authMiddleware, getDocumentById);
router.delete("/:documentId", authMiddleware, deleteDocument);
router.post("/ask", authMiddleware, askDocumentQuestion);
router.post("/ask/stream", authMiddleware, askDocumentQuestionStream);

export default router;
