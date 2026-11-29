import {
  saveMemory,
  searchMemories,
  deleteMemory,
  updateMemory,
} from "../services/memoryService.js";
import Memory from "../models/Memory.js";
import mongoose from "mongoose";

// POST: Create a new memory
export const createMemory = async (req, res) => {
  try {
    const { text, topic, sourceType } = req.body;

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: "Memory text must be a non-empty string.",
      });
    }

    const userId = req.user.userId;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const memory = await saveMemory(text, userId, topic, sourceType);

    return res.status(201).json({
      success: true,
      message: "Memory created successfully!",
      data: memory,
    });
  } catch (error) {
    console.error("Create memory error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create memory.",
    });
  }
};

// GET: Fetch all memories belonging to logged-in user
export const getAllMemories = async (req, res) => {
  try {
    const userId = req.user.userId;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const memories = await Memory.find({ userId }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Memories fetched successfully!",
      count: memories.length,
      data: memories,
    });
  } catch (error) {
    console.error("Get memories error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch memories.",
    });
  }
};

// POST: Search existing memories
export const searchMemory = async (req, res) => {
  try {
    const { query } = req.body;
    const userId = req.user.userId;

    if (typeof query !== "string" || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: "Search query must be a non-empty string.",
      });
    }

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const results = await searchMemories(query, userId);

    return res.status(200).json({
      success: true,
      message: "Memory search completed!",
      results,
    });
  } catch (error) {
    console.error("Search memory error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to search memories.",
    });
  }
};

// DELETE: Delete a memory belonging to the logged-in user
export const removeMemory = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    // Validate MongoDB ID
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid memory ID.",
      });
    }

    // Delete memory using service
    const deletedMemory = await deleteMemory(id, userId);

    // Memory not found or doesn't belong to user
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
    console.error("Delete memory controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete memory.",
    });
  }
};

export const updateMemoryController = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    // Check whether the ID is valid
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid memory ID",
      });
    }

    const { text, topic, sourceType } = req.body;

    // Prepare only the fields we allow users to update
    const updates = {};

    if (text !== undefined) {
      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({
          success: false,
          message: "Memory text cannot be empty",
        });
      }

      updates.text = text.trim();
    }

    if (topic !== undefined) {
      if (typeof topic !== "string") {
        return res.status(400).json({
          success: false,
          message: "Topic must be a string",
        });
      }

      updates.topic = topic.trim() || "General";
    }

    if (sourceType !== undefined) {
      const allowedTypes = ["note", "text", "pdf", "youtube"];

      if (!allowedTypes.includes(sourceType)) {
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
    console.error("Update memory controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update memory",
    });
  }
};
