import qdrant from "../config/qdrant.js";
import Memory from "../models/Memory.js";
import { generateQueryEmbedding } from "../ai/embeddings/embeddingService.js";

const COLLECTION_NAME = "recallit_knowledge_e5";

export const searchMemorySources = async (
  query,
  userId,
  limit = 5,
  existingVector = null,
) => {
  // Reuse the embedding if RAG has already generated it.
  const queryVector =
  existingVector ?? (await generateQueryEmbedding(query));

  if (!Array.isArray(queryVector) || queryVector.length !== 384) {
    throw new Error("Invalid query embedding.");
  }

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
      ],
      // Memory points have mongoMemoryId.
      // PDF chunks do not, so exclude points where it is empty.
      must_not: [
        {
          is_empty: {
            key: "mongoMemoryId",
          },
        },
      ],
    },
  });

  const points = searchResults.points ?? [];

  if (points.length === 0) {
    return [];
  }

  // Get MongoDB IDs from Qdrant payloads.
  const memoryIds = [
    ...new Set(
      points.map((point) => point.payload?.mongoMemoryId).filter(Boolean),
    ),
  ];

  // Verify ownership and fetch actual memory records.
  const memories = await Memory.find({
    _id: { $in: memoryIds },
    userId,
  }).select("_id text topic sourceType createdAt");

  const memoryMap = new Map(
    memories.map((memory) => [memory._id.toString(), memory]),
  );

  // Preserve Qdrant's similarity order.
  return points
    .map((point) => {
      const memoryId = point.payload?.mongoMemoryId?.toString();
      const memory = memoryMap.get(memoryId);

      if (!memory) return null;

      return {
        score: point.score,
        memoryId: memory._id.toString(),
        text: memory.text,
        topic: memory.topic,
        memorySourceType: memory.sourceType,
        createdAt: memory.createdAt,
      };
    })
    .filter(Boolean);
};
