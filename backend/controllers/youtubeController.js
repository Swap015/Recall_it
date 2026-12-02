import { ingestYouTubeVideo } from "../services/youtubeIngestionService.js";

export const addYouTubeVideo = async (req, res) => {
  try {
    const { videoUrl } = req.body;
    const userId = req.user.userId;

    if (!videoUrl || typeof videoUrl !== "string") {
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
    console.error("YouTube ingestion error:", error.message);

    const statusCode =
      error.message === "You have already added this video."
        ? 409
        : error.message.includes("valid YouTube URL")
          ? 400
          : error.message.includes("No transcript available")
            ? 422
            : 500;

    return res.status(statusCode).json({
      success: false,
      message: error.message || "Failed to process YouTube video.",
    });
  }
};
