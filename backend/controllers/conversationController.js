import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import ChatMessage from "../models/ChatMessage.js";

// Create conversation
export const createConversation = async (req, res) => {
  try {
    const conversation = await Conversation.create({
      userId: req.user.userId,
      title: "New chat",
    });

    return res.status(201).json({
      message: "Conversation created successfully",
      conversation,
    });
  } catch (error) {
    console.error("Create conversation error:", {
      name: error.name,
      code: error.code,
    });

    return res.status(500).json({
      message: "Failed to create conversation.",
    });
  }
};

// Get all conversations
export const getConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      userId: req.user.userId,
    }).sort({ updatedAt: -1 });

    return res.status(200).json({ conversations });
  } catch (error) {
    console.error("Get conversations error:", {
      name: error.name,
      code: error.code,
    });

    return res.status(500).json({
      message: "Failed to fetch conversations.",
    });
  }
};

// Get conversation with messages
export const getConversationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: id,
      userId: req.user.userId,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const messages = await ChatMessage.find({
      conversationId: id,
      userId: req.user.userId,
    }).sort({ createdAt: 1, _id: 1 });

    return res.status(200).json({
      conversation,
      messages,
    });
  } catch (error) {
    console.error("Get conversation error:", {
      name: error.name,
      code: error.code,
    });

    return res.status(500).json({
      message: "Failed to fetch conversation.",
    });
  }
};

// Rename conversation
export const renameConversation = async (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body ?? {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid conversation ID",
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        message: "A valid title is required",
      });
    }

    const conversation = await Conversation.findOneAndUpdate(
      {
        _id: id,
        userId: req.user.userId,
      },
      { title: title.trim() },
      { new: true, runValidators: true },
    );

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    return res.status(200).json({
      message: "Conversation renamed successfully",
      conversation,
    });
  } catch (error) {
    console.error("Rename conversation error:", {
      name: error.name,
      code: error.code,
    });

    return res.status(500).json({
      message: "Failed to rename conversation.",
    });
  }
};

// Delete conversation and its messages
export const deleteConversation = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOneAndDelete({
      _id: id,
      userId: req.user.userId,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    await ChatMessage.deleteMany({
      conversationId: id,
      userId: req.user.userId,
    });

    return res.status(200).json({
      message: "Conversation deleted successfully",
    });
  } catch (error) {
    console.error("Delete conversation error:", {
      name: error.name,
      code: error.code,
    });

    return res.status(500).json({
      message: "Failed to delete conversation.",
    });
  }
};