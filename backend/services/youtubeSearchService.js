import qdrant from "../config/qdrant.js";
import VideoChunk from "../models/VideoChunk.js";
import YouTubeVideo from "../models/YouTubeVideo.js";
import { generateQueryEmbedding } from "../ai/embeddings/embeddingService.js";
import mongoose from "mongoose";

const COLLECTION_NAME = "recallit_knowledge_e5";

export const searchYouTubeSources = async (
  query,
  userId,
  limit = 5,
  existingVector = null,
  videoRecordId = null,
) => {
  // 1. Generate embedding, unless one was already provided.
  const queryVector = existingVector ?? (await generateQueryEmbedding(query));

  if (!Array.isArray(queryVector) || queryVector.length !== 384) {
    throw new Error("Invalid query embedding.");
  }

  console.log("Runtime userId:", userId);
  console.log("MongoDB database:", mongoose.connection.name);
  console.log("MongoDB host:", mongoose.connection.host);

  const totalChunks = await VideoChunk.countDocuments({
    userId,
  });

  console.log("Total MongoDB video chunks:", totalChunks);

  // 2. Search only this user's YouTube transcript chunks.
  const searchResults = await qdrant.query(COLLECTION_NAME, {
    query: queryVector,
    limit,
    with_payload: true,
    with_vector: false,

    filter: {
      must: [
        {
          key: "userId",
          match: { value: userId.toString() },
        },
        {
          key: "sourceType",
          match: { value: "youtube" },
        },
        ...(videoRecordId
          ? [
              {
                key: "mongoVideoId",
                match: { value: videoRecordId.toString() },
              },
            ]
          : []),
      ],
    },
  });
  console.log("Raw Qdrant YouTube points:", searchResults.points?.length);
  console.log("First Qdrant payload:", searchResults.points?.[0]?.payload);
  const points = searchResults.points ?? [];

  if (points.length === 0) return [];

  // 3. Collect video IDs and chunk indexes.
  const videoIds = [
    ...new Set(
      points.map((point) => point.payload?.mongoVideoId).filter(Boolean),
    ),
  ];

  const chunkIndexes = [
    ...new Set(
      points
        .map((point) => point.payload?.chunkIndex)
        .filter((index) => index !== undefined),
    ),
  ];

  // 4. Fetch matching videos and transcript chunks.
  const [videos, chunks] = await Promise.all([
    YouTubeVideo.find({
      _id: { $in: videoIds },
      userId,
      status: "completed",
    }).select("_id videoId title videoUrl"),

    VideoChunk.find({
      videoId: { $in: videoIds },
      userId,
      chunkIndex: { $in: chunkIndexes },
    }).select("_id videoId text chunkIndex startTime endTime qdrantPointId"),
  ]);
  console.log("Matching videos:", videos.length);
  console.log("Matching chunks:", chunks.length);

  // 5. Create lookup maps.
  const videoMap = new Map(
    videos.map((video) => [video._id.toString(), video]),
  );

  const chunkMap = new Map(chunks.map((chunk) => [chunk.qdrantPointId, chunk]));

  // 6. Return results with original timestamps.
  return points
    .map((point) => {
      const payload = point.payload ?? {};

      const chunk = chunkMap.get(point.id);
      const video = videoMap.get(payload.mongoVideoId?.toString());

      if (!chunk || !video) return null;

      return {
        score: point.score,

        videoRecordId: video._id.toString(),
        youtubeVideoId: video.videoId,
        videoTitle: video.title,
        videoUrl: video.videoUrl,

        text: chunk.text,
        chunkIndex: chunk.chunkIndex,
        startTime: chunk.startTime,
        endTime: chunk.endTime,
      };
    })
    .filter(Boolean);
};
