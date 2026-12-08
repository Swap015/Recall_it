import {
  saveMemory,
  searchMemories,
  deleteMemory,
  updateMemory,
} from "../services/memoryService.js";

import Memory from "../models/Memory.js";
import mongoose from "mongoose";

const ALLOWED_SOURCE_TYPES = ["note", "text", "pdf", "youtube"];

const MAX_MEMORY_LENGTH = 10000;
const MAX_TOPIC_LENGTH = 100;
const MAX_QUERY_LENGTH = 1000;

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
// CREATE MEMORY
// ==========================================

export const createMemory = async (req, res) => {
  try {
    const { text, topic, sourceType } = req.body ?? {};

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: "Memory text must be a non-empty string.",
      });
    }

    if (text.trim().length > MAX_MEMORY_LENGTH) {
      return res.status(400).json({
        success: false,
        message: "Memory text is too long.",
      });
    }

    if (
      topic !== undefined &&
      (typeof topic !== "string" || topic.trim().length > MAX_TOPIC_LENGTH)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid topic.",
      });
    }

    if (
      sourceType !== undefined &&
      !ALLOWED_SOURCE_TYPES.includes(sourceType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid source type.",
      });
    }

    const userId = req.user.userId;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const memory = await saveMemory(
      text.trim(),
      userId,
      topic?.trim() || "General",
      sourceType ?? "note",
    );

    return res.status(201).json({
      success: true,
      message: "Memory created successfully!",
      data: memory,
    });
  } catch (error) {
    logError("Create memory error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create memory.",
    });
  }
};

// ==========================================
// GET ALL MEMORIES
// ==========================================

export const getAllMemories = async (req, res) => {
  try {
    const userId = req.user.userId;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const memories = await Memory.find({
      userId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Memories fetched successfully!",
      count: memories.length,
      data: memories,
    });
  } catch (error) {
    logError("Get memories error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch memories.",
    });
  }
};

// ==========================================
// SEARCH MEMORY
// ==========================================

export const searchMemory = async (req, res) => {
  try {
    const { query } = req.body ?? {};
    const userId = req.user.userId;

    if (typeof query !== "string" || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: "Search query must be a non-empty string.",
      });
    }

    if (query.trim().length > MAX_QUERY_LENGTH) {
      return res.status(400).json({
        success: false,
        message: "Search query is too long.",
      });
    }

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const results = await searchMemories(query.trim(), userId);

    return res.status(200).json({
      success: true,
      message: "Memory search completed!",
      results,
    });
  } catch (error) {
    logError("Search memory error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to search memories.",
    });
  }
};

// ==========================================
// DELETE MEMORY
// ==========================================

export const removeMemory = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid memory ID.",
      });
    }

    const deletedMemory = await deleteMemory(id, userId);

    if (!deletedMemory) {
      return res.status(404).json({
        success: false,
        message: "Memory not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Memory deleted successfully!",
    });
  } catch (error) {
    logError("Delete memory controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete memory.",
    });
  }
};

// ==========================================
// UPDATE MEMORY
// ==========================================

export const updateMemoryController = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid memory ID",
      });
    }

    const { text, topic, sourceType } = req.body ?? {};

    const updates = {};

    // Validate memory text
    if (text !== undefined) {
      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({
          success: false,
          message: "Memory text cannot be empty",
        });
      }

      if (text.trim().length > MAX_MEMORY_LENGTH) {
        return res.status(400).json({
          success: false,
          message: "Memory text is too long.",
        });
      }

      updates.text = text.trim();
    }

    // Validate topic
    if (topic !== undefined) {
      if (typeof topic !== "string") {
        return res.status(400).json({
          success: false,
          message: "Topic must be a string",
        });
      }

      if (topic.trim().length > MAX_TOPIC_LENGTH) {
        return res.status(400).json({
          success: false,
          message: "Topic is too long.",
        });
      }

      updates.topic = topic.trim() || "General";
    }

    // Validate source type
    if (sourceType !== undefined) {
      if (!ALLOWED_SOURCE_TYPES.includes(sourceType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid source type",
        });
      }

      updates.sourceType = sourceType;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    const updatedMemory = await updateMemory(id, userId, updates);

    if (!updatedMemory) {
      return res.status(404).json({
        success: false,
        message: "Memory not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Memory updated successfully",
      data: updatedMemory,
    });
  } catch (error) {
    logError("Update memory controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update memory",
    });
  }
};
