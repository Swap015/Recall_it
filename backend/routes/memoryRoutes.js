import express from "express";

import {
  createMemory,
  getAllMemories,
  removeMemory,
  searchMemory,
  updateMemoryController,
} from "../controllers/memoryController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", authMiddleware, createMemory);

router.get("/", authMiddleware, getAllMemories);

router.post("/search", authMiddleware, searchMemory);

router.delete("/:id", authMiddleware, removeMemory);

router.patch("/:id", authMiddleware, updateMemoryController);

export default router;
