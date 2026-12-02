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
        sourceNumber: {
          type: Number,
          required: true,
        },

        sourceType: {
          type: String,
          enum: ["pdf", "memory", "youtube"],
          required: true,
        },

        // PDF source fields
        documentId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Document",
        },
        documentTitle: String,
        pageNumber: Number,

        // Memory source fields
        memoryId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Memory",
        },
        memoryTopic: String,
        memorySourceType: String,
        memoryCreatedAt: Date,

        // YouTube source fields
        videoRecordId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "YouTubeVideo",
        },
        videoTitle: String,
        videoUrl: String,
        startTime: Number,
        endTime: Number,

        // Shared field
        chunkIndex: Number,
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

export default mongoose.model("ChatMessage", chatMessageSchema);
