import mongoose from "mongoose";

import { ingestYouTubeVideo } from "../services/youtubeIngestionService.js";
import YouTubeVideo from "../models/YouTubeVideo.js";
import VideoChunk from "../models/VideoChunk.js";
import qdrant from "../config/qdrant.js";

const COLLECTION_NAME = "recallit_knowledge_gemini";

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
// ADD AND PROCESS YOUTUBE VIDEO
// ==========================================

export const addYouTubeVideo = async (req, res) => {
  try {
    const { videoUrl } = req.body ?? {};
    const userId = req.user.userId;

    if (typeof videoUrl !== "string" || !videoUrl.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a YouTube video URL.",
      });
    }

    const result = await ingestYouTubeVideo(videoUrl.trim(), userId);

    return res.status(201).json({
      success: true,
      message: result.message,
      video: result.video,
      totalChunks: result.totalChunks,
    });
  } catch (error) {
    const errorMessage = error.message || "";

    // 1. Handle duplicate video.
    if (
      errorMessage === "You have already added this video." ||
      error.code === 11000
    ) {
      return res.status(409).json({
        success: false,
        message: "You have already added this video.",
      });
    }

    // 2. Handle invalid YouTube URL.
    if (errorMessage.includes("valid YouTube URL")) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid YouTube URL.",
      });
    }

    // 3. Handle unavailable transcript.
    if (errorMessage.includes("No transcript available")) {
      return res.status(422).json({
        success: false,
        message:
          "No transcript available for this video. Please try a video with captions.",
      });
    }

    // 4. Handle unavailable or restricted videos.
    if (
      errorMessage === "YouTube video is unavailable." ||
      errorMessage === "Unable to access this YouTube video."
    ) {
      return res.status(422).json({
        success: false,
        message:
          "This YouTube video is unavailable or restricted. Please try another video.",
      });
    }

    // 5. Handle exhausted Supadata credits.
    if (errorMessage === "YouTube transcript credits exhausted.") {
      logError("YouTube transcript credits exhausted:", error);

      return res.status(503).json({
        success: false,
        message:
          "The monthly YouTube transcript limit has been reached. Please try again later.",
      });
    }

    // 6. Handle external API request limits.
    if (errorMessage.includes("YouTube transcript request limit reached")) {
      return res.status(429).json({
        success: false,
        message: "Too many transcript requests. Please try again shortly.",
      });
    }

    // 7. Handle request timeout.
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      logError("YouTube processing timeout:", error);

      return res.status(504).json({
        success: false,
        message: "YouTube video processing timed out. Please try again.",
      });
    }

    // 8. Handle transcript provider configuration errors.
    if (
      errorMessage === "SUPADATA_API_KEY is not configured." ||
      errorMessage === "Invalid Supadata API credentials."
    ) {
      logError("YouTube provider configuration error:", error);

      return res.status(503).json({
        success: false,
        message: "YouTube transcript service is temporarily unavailable.",
      });
    }

    // 9. Handle transcript not immediately available.
    if (errorMessage.includes("Transcript is not immediately available")) {
      return res.status(422).json({
        success: false,
        message:
          "The transcript is currently unavailable. Please try another video.",
      });
    }

    // 10. Handle unexpected provider responses.
    if (
      errorMessage.startsWith("Supadata API failed") ||
      errorMessage === "Unable to retrieve YouTube video details." ||
      errorMessage === "Invalid transcript segment timestamps."
    ) {
      logError("YouTube transcript provider error:", error);

      return res.status(502).json({
        success: false,
        message:
          "Unable to retrieve YouTube video information. Please try again later.",
      });
    }

    // 11. Handle external API connection failure.
    if (error instanceof TypeError && errorMessage === "fetch failed") {
      logError("External API connection error:", error);

      return res.status(503).json({
        success: false,
        message:
          "An external service is temporarily unavailable. Please try again later.",
      });
    }

    // 12. Handle unexpected internal errors.
    logError("YouTube ingestion error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to process YouTube video.",
    });
  }
};

// ==========================================
// GET ALL SAVED YOUTUBE VIDEOS
// ==========================================

export const getUserYouTubeVideos = async (req, res) => {
  try {
    const userId = req.user.userId;

    const videos = await YouTubeVideo.find({
      userId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      videos,
    });
  } catch (error) {
    logError("Fetch YouTube videos error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch YouTube videos.",
    });
  }
};

// ==========================================
// GET VIDEO DETAILS AND TRANSCRIPT CHUNKS
// ==========================================

export const getYouTubeVideoById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID.",
      });
    }

    const video = await YouTubeVideo.findOne({
      _id: id,
      userId,
    });

    if (!video) {
      return res.status(404).json({
        success: false,
        message: "YouTube video not found.",
      });
    }

    const chunks = await VideoChunk.find({
      videoId: video._id,
      userId,
    })
      .sort({ chunkIndex: 1 })
      .select("text chunkIndex startTime endTime")
      .lean();

    return res.status(200).json({
      success: true,
      video,
      totalChunks: chunks.length,
      chunks,
    });
  } catch (error) {
    logError("Fetch YouTube video error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch YouTube video details.",
    });
  }
};

// ==========================================
// DELETE VIDEO, CHUNKS AND EMBEDDINGS
// ==========================================

export const deleteYouTubeVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID.",
      });
    }

    const video = await YouTubeVideo.findOne({
      _id: id,
      userId,
    });

    if (!video) {
      return res.status(404).json({
        success: false,
        message: "YouTube video not found.",
      });
    }

    // Prevent deletion during ingestion
    if (video.status === "processing" || video.status === "pending") {
      return res.status(409).json({
        success: false,
        message: "Cannot delete a video while it is processing.",
      });
    }

    // Delete all related vectors from Qdrant
    await qdrant.delete(COLLECTION_NAME, {
      wait: true,
      filter: {
        must: [
          {
            key: "userId",
            match: {
              value: userId.toString(),
            },
          },
          {
            key: "sourceType",
            match: {
              value: "youtube",
            },
          },
          {
            key: "mongoVideoId",
            match: {
              value: video._id.toString(),
            },
          },
        ],
      },
    });

    // Delete transcript chunks from MongoDB
    await VideoChunk.deleteMany({
      videoId: video._id,
      userId,
    });

    // Delete the original video record
    await YouTubeVideo.deleteOne({
      _id: video._id,
      userId,
    });

    return res.status(200).json({
      success: true,
      message: "YouTube video deleted successfully.",
    });
  } catch (error) {
    logError("Delete YouTube video error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete YouTube video.",
    });
  }
};
