import qdrant from "../config/qdrant.js";
import VideoChunk from "../models/VideoChunk.js";
import YouTubeVideo from "../models/YouTubeVideo.js";
import { generateQueryEmbedding } from "../ai/embeddings/embeddingService.js";
import mongoose from "mongoose";

const COLLECTION_NAME = "recallit_knowledge_gemini";
const EMBEDDING_SIZE = 384;
const MAX_SEARCH_LIMIT = 50;

export const searchYouTubeSources = async (
  query,
  userId,
  limit = 5,
  existingVector = null,
  videoRecordId = null,
) => {
  // 1. Validate input.
  if (!mongoose.isObjectIdOrHexString(userId)) {
    throw new Error("Invalid user ID.");
  }

  if (
    videoRecordId !== null &&
    !mongoose.isObjectIdOrHexString(videoRecordId)
  ) {
    throw new Error("Invalid video record ID.");
  }

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > MAX_SEARCH_LIMIT
  ) {
    throw new Error("Invalid search limit.");
  }

  if (
    existingVector === null &&
    (typeof query !== "string" || !query.trim())
  ) {
    throw new Error("Search query is required.");
  }

  // 2. Generate embedding unless one was already provided.
  const queryVector =
    existingVector ?? (await generateQueryEmbedding(query));

  // 3. Validate embedding.
  if (
    !Array.isArray(queryVector) ||
    queryVector.length !== EMBEDDING_SIZE ||
    !queryVector.every(Number.isFinite)
  ) {
    throw new Error("Invalid query embedding.");
  }

  // 4. Search only this user's YouTube transcript chunks.
  const searchResults = await qdrant.query(COLLECTION_NAME, {
    query: queryVector,
    limit,
    with_payload: true,
    with_vector: false,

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

        // Restrict search to a specific video when provided.
        ...(videoRecordId
          ? [
              {
                key: "mongoVideoId",
                match: {
                  value: videoRecordId.toString(),
                },
              },
            ]
          : []),
      ],
    },
  });

  const points = searchResults.points ?? [];

  if (points.length === 0) {
    return [];
  }

  // 5. Collect valid MongoDB video IDs.
  const videoIds = [
    ...new Set(
      points
        .map((point) =>
          point.payload?.mongoVideoId?.toString(),
        )
        .filter((id) =>
          mongoose.isObjectIdOrHexString(id),
        ),
    ),
  ];

  // 6. Collect Qdrant point IDs.
  const pointIds = [
    ...new Set(
      points
        .map((point) => point.id)
        .filter(
          (id) => typeof id === "string" && id.trim(),
        ),
    ),
  ];

  if (videoIds.length === 0 || pointIds.length === 0) {
    return [];
  }

  // 7. Fetch matching videos and transcript chunks.
  const [videos, chunks] = await Promise.all([
    YouTubeVideo.find({
      _id: { $in: videoIds },
      userId,
      status: "completed",
    })
      .select("_id videoId title videoUrl")
      .lean(),

    VideoChunk.find({
      videoId: { $in: videoIds },
      userId,
      qdrantPointId: { $in: pointIds },
    })
      .select(
        "_id videoId text chunkIndex startTime endTime qdrantPointId",
      )
      .lean(),
  ]);

  // 8. Create lookup maps.
  const videoMap = new Map(
    videos.map((video) => [
      video._id.toString(),
      video,
    ]),
  );

  const chunkMap = new Map(
    chunks.map((chunk) => [
      chunk.qdrantPointId,
      chunk,
    ]),
  );

  // 9. Return results with original transcript timestamps.
  return points
    .map((point) => {
      const payload = point.payload ?? {};

      const chunk = chunkMap.get(point.id);

      const video = videoMap.get(
        payload.mongoVideoId?.toString(),
      );

      // Ignore missing or inconsistent records.
      if (!chunk || !video) {
        return null;
      }

      // Ensure the chunk belongs to the matching video.
      if (
        chunk.videoId.toString() !== video._id.toString()
      ) {
        return null;
      }

      // Validate transcript content.
      if (
        typeof chunk.text !== "string" ||
        !chunk.text.trim()
      ) {
        return null;
      }

      // Validate score and original timestamps.
      if (
        !Number.isFinite(point.score) ||
        !Number.isFinite(chunk.startTime) ||
        !Number.isFinite(chunk.endTime) ||
        chunk.startTime < 0 ||
        chunk.endTime < chunk.startTime
      ) {
        return null;
      }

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