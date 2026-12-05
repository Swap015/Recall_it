import { randomUUID } from "crypto";

import qdrant from "../config/qdrant.js";
import YouTubeVideo from "../models/YouTubeVideo.js";
import VideoChunk from "../models/VideoChunk.js";

import { getYouTubeTranscript } from "./youtubeTranscriptService.js";
import { createYouTubeChunks } from "./youtubeChunkService.js";
import { generatePassageEmbedding } from "../ai/embeddings/embeddingService.js";

const COLLECTION_NAME = "recallit_knowledge_e5";

export const ingestYouTubeVideo = async (videoUrl, userId) => {
  let video = null;

  try {
    // 1. Extract transcript and video details.
    const transcript = await getYouTubeTranscript(videoUrl);

    // 2. Check whether this user already added this video.
    const existingVideo = await YouTubeVideo.findOne({
      userId,
      videoId: transcript.videoId,
    });

    if (existingVideo) {
      throw new Error("You have already added this video.");
    }

    // 3. Create video record.
    video = await YouTubeVideo.create({
      userId,
      videoId: transcript.videoId,
      videoUrl: transcript.videoUrl,
      title: transcript.title,
      channelName: transcript.channelName,
      thumbnail: `https://img.youtube.com/vi/${transcript.videoId}/hqdefault.jpg`,
      status: "processing",
    });

    // 4. Split transcript into chunks.
    const chunks = createYouTubeChunks(transcript.segments);

    const points = [];
    const mongoChunks = [];

    // 5. Generate embeddings and prepare MongoDB records.
    for (const chunk of chunks) {
      const vector = await generatePassageEmbedding(chunk.text);

      if (!Array.isArray(vector) || vector.length !== 384) {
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

    // 6. Save transcript chunks in MongoDB.
    await VideoChunk.insertMany(mongoChunks);

    // 7. Save embeddings in Qdrant.
    await qdrant.upsert(COLLECTION_NAME, {
      wait: true,
      points,
    });

    // 8. Mark video as completed.
    video.status = "completed";
    await video.save();

    return {
      video,
      totalChunks: chunks.length,
      message: "YouTube video ingested successfully.",
    };
  } catch (error) {
    console.error("YouTube ingestion failed:", error);
    if (video) {
      video.status = "failed";
      await video.save();
    }

    throw error;
  }
};
