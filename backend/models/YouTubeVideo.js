import mongoose from "mongoose";

const youtubeVideoSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    videoId: {
      type: String,
      required: true,
    },

    title: {
      type: String,
      default: "",
    },

    videoUrl: {
      type: String,
      required: true,
    },

    thumbnail: {
      type: String,
      default: "",
    },

    channelName: {
      type: String,
      default: "",
    },

    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending",
    },

    summary: {
      type: String,
      default: "",
    },

    topics: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true },
);

// Prevent the same video being added twice by one user.
youtubeVideoSchema.index({ userId: 1, videoId: 1 }, { unique: true });

const YouTubeVideo = mongoose.model("YouTubeVideo", youtubeVideoSchema);

export default YouTubeVideo;
