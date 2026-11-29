import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    originalFileName: {
      type: String,
      required: true,
    },

    sourceType: {
      type: String,
      enum: ["pdf", "youtube"],
      required: true,
    },

    // Location of the original uploaded file
    filePath: {
      type: String,
      default: null,
    },

    // Original file size in bytes
    fileSize: {
      type: Number,
      default: 0,
    },

    // Example: application/pdf
    mimeType: {
      type: String,
      default: null,
    },

    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending",
    },

    totalPages: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

const Document = mongoose.model("Document", documentSchema);

export default Document;
