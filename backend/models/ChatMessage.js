import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },

    content: {
      type: String,
      required: true,
    },

    sources: [
      {
        sourceNumber: Number,

        // Identify whether the reference is a PDF or saved memory.
        sourceType: {
          type: String,
          enum: ["pdf", "memory"],
        },

        // PDF reference fields
        documentId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Document",
        },
        documentTitle: String,
        pageNumber: Number,
        chunkIndex: Number,

        // Memory reference fields
        memoryId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Memory",
        },
        memoryTopic: String,
        memorySourceType: String,
        memoryCreatedAt: Date,
      },
    ],
  },
  {
    timestamps: true,
  },
);

chatMessageSchema.index({
  conversationId: 1,
  createdAt: 1,
});

const ChatMessage = mongoose.model("ChatMessage", chatMessageSchema);

export default ChatMessage;
