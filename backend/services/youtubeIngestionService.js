import { randomUUID } from "node:crypto";

import qdrant from "../config/qdrant.js";
import YouTubeVideo from "../models/YouTubeVideo.js";
import VideoChunk from "../models/VideoChunk.js";

import {
  extractVideoId,
  getYouTubeTranscript,
} from "./youtubeTranscriptService.js";
import { createYouTubeChunks } from "./youtubeChunkService.js";
import { generatePassageEmbedding } from "../ai/embeddings/embeddingService.js";

const COLLECTION_NAME = "recallit_knowledge_gemini";
const EMBEDDING_SIZE = 384;
const BATCH_SIZE = 10;

export const ingestYouTubeVideo = async (videoUrl, userId) => {
  let video = null;

  const attemptedPointIds = [];

  try {
    // 1. Validate input.
    if (typeof videoUrl !== "string" || !videoUrl.trim()) {
      throw new Error("YouTube video URL is required.");
    }

    if (!userId) {
      throw new Error("User ID is required.");
    }

    // 2. Extract video ID without consuming API credits.
    const videoId = extractVideoId(videoUrl);

    // 3. Check duplicate before calling Supadata.
    const existingVideo = await YouTubeVideo.findOne({
      userId,
      videoId,
    });

    if (existingVideo) {
      throw new Error("You have already added this video.");
    }

    // Fetch transcript only for a new video.
    const transcript = await getYouTubeTranscript(videoUrl);

    // 4. Create video record.
    video = await YouTubeVideo.create({
      userId,
      videoId: transcript.videoId,
      videoUrl: transcript.videoUrl,
      title: transcript.title,
      channelName: transcript.channelName,
      thumbnail: `https://img.youtube.com/vi/${transcript.videoId}/hqdefault.jpg`,
      status: "processing",
    });

    // 5. Split transcript into chunks.
    const chunks = createYouTubeChunks(transcript.segments);

    if (chunks.length === 0) {
      throw new Error("No readable transcript chunks found.");
    }

    // 6. Process transcript chunks in batches.
    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      const batch = chunks.slice(i, i + BATCH_SIZE);

      const points = [];
      const mongoChunks = [];

      // 7. Generate embeddings and prepare records.
      for (const chunk of batch) {
        const vector = await generatePassageEmbedding(chunk.text);

        if (
          !Array.isArray(vector) ||
          vector.length !== EMBEDDING_SIZE ||
          !vector.every(Number.isFinite)
        ) {
          throw new Error("Invalid YouTube chunk embedding.");
        }

        const pointId = randomUUID();

        mongoChunks.push({
          videoId: video._id,
          userId,
          text: chunk.text,
          chunkIndex: chunk.chunkIndex,
          startTime: chunk.startTime,
          endTime: chunk.endTime,
          qdrantPointId: pointId,
        });

        points.push({
          id: pointId,
          vector,

          payload: {
            userId: userId.toString(),
            sourceType: "youtube",
            mongoVideoId: video._id.toString(),
            chunkIndex: chunk.chunkIndex,
            startTime: chunk.startTime,
            endTime: chunk.endTime,
            text: chunk.text,
          },
        });
      }

      // 8. Save transcript chunks in MongoDB.
      await VideoChunk.insertMany(mongoChunks);

      // Track attempted writes before Qdrant upsert.
      attemptedPointIds.push(...points.map((point) => point.id));

      // 9. Save embeddings in Qdrant.
      await qdrant.upsert(COLLECTION_NAME, {
        wait: true,
        points,
      });
    }

    // 10. Mark video as completed.
    video.status = "completed";

    await video.save();

    return {
      video,
      totalChunks: chunks.length,
      message: "YouTube video ingested successfully.",
    };
  } catch (error) {
    // 11. Log sanitized ingestion errors.
    console.error("YouTube ingestion failed:", {
      name: error.name,
      code: error.code,
      videoId: video?._id?.toString(),
    });

    // 12. Attempt Qdrant vector rollback.
    if (attemptedPointIds.length > 0) {
      try {
        for (let i = 0; i < attemptedPointIds.length; i += BATCH_SIZE) {
          await qdrant.delete(COLLECTION_NAME, {
            wait: true,
            points: attemptedPointIds.slice(i, i + BATCH_SIZE),
          });
        }
      } catch (cleanupError) {
        console.error("YouTube vector rollback failed:", {
          name: cleanupError.name,
          code: cleanupError.code,
          videoId: video?._id?.toString(),
        });
      }
    }

    if (video) {
      // 13. Attempt MongoDB chunk rollback.
      try {
        await VideoChunk.deleteMany({
          videoId: video._id,
          userId,
        });
      } catch (cleanupError) {
        console.error("YouTube chunk rollback failed:", {
          name: cleanupError.name,
          code: cleanupError.code,
          videoId: video._id.toString(),
        });
      }

      // 14. Mark video as failed independently.
      try {
        video.status = "failed";

        await video.save();
      } catch (statusError) {
        console.error("Failed to update YouTube video status:", {
          name: statusError.name,
          code: statusError.code,
          videoId: video._id.toString(),
        });
      }
    }

    // Preserve the original error.
    throw error;
  }
};
