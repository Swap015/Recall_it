import { randomUUID } from "node:crypto";

import qdrant from "../../config/qdrant.js";

import {
  generateQueryEmbedding,
  generatePassageEmbedding,
} from "../embeddings/embeddingService.js";

const COLLECTION_NAME = "recallit_knowledge_gemini";

// Save a new memory in Qdrant
export const saveMemory = async (
  text,
  userId,
  topic = "General",
  sourceType = "note",
  mongoMemoryId,
) => {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Memory text is required.");
  }

  if (!userId || !mongoMemoryId) {
    throw new Error("User ID and memory ID are required.");
  }

  // Generate passage embedding
  const vector = await generatePassageEmbedding(text);

  const id = randomUUID();

  await qdrant.upsert(COLLECTION_NAME, {
    wait: true,

    points: [
      {
        id,
        vector,
        payload: {
          userId: userId.toString(),
          mongoMemoryId: mongoMemoryId.toString(),
          text,
          topic,
          sourceType,
          createdAt: new Date().toISOString(),
        },
      },
    ],
  });

  return id;
};

// Retrieve a stored memory using its ID
export const getMemoryById = async (id, userId) => {
  if (!id || !userId) {
    throw new Error("Point ID and user ID are required.");
  }

  const result = await qdrant.retrieve(COLLECTION_NAME, {
    ids: [id],
    with_payload: true,
    with_vector: false,
  });

  // Return only memories belonging to the current user
  return result.filter(
    (point) =>
      point.payload?.userId === userId.toString() &&
      Boolean(point.payload?.mongoMemoryId),
  );
};

// Search memories belonging to a particular user
export const searchMemories = async (query, userId) => {
  if (typeof query !== "string" || !query.trim()) {
    throw new Error("Search query is required.");
  }

  if (!userId) {
    throw new Error("User ID is required.");
  }

  // Generate query embedding
  const queryVector = await generateQueryEmbedding(query);

  const response = await qdrant.query(COLLECTION_NAME, {
    query: queryVector,
    limit: 3,

    filter: {
      must: [
        {
          key: "userId",
          match: {
            value: userId.toString(),
          },
        },
      ],

      must_not: [
        {
          is_empty: {
            key: "mongoMemoryId",
          },
        },
      ],
    },

    with_payload: true,
    with_vector: false,
  });

  return (response.points ?? [])
    .filter((result) => result.payload)
    .map((result) => ({
      id: result.id,
      mongoMemoryId: result.payload.mongoMemoryId,
      score: result.score,
      userId: result.payload.userId,
      text: result.payload.text,
      topic: result.payload.topic,
      sourceType: result.payload.sourceType,
      createdAt: result.payload.createdAt,
    }));
};
