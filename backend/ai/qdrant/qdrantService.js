import { randomUUID } from "node:crypto";

import qdrant from "../../config/qdrant.js";

import {
  generateQueryEmbedding,
  generatePassageEmbedding,
} from "../embeddings/embeddingService.js";

const COLLECTION_NAME = "recallit_knowledge_e5";

// Save a new memory in Qdrant
export const saveMemory = async (
  text,
  userId,
  topic = "General",
  sourceType = "note",
  mongoMemoryId,
) => {
  try {
    // Generate passage embedding
    const vector = await generatePassageEmbedding(text);

    const id = randomUUID();

    await qdrant.upsert(COLLECTION_NAME, {
      points: [
        {
          id,
          vector,
          payload: {
            userId,
            mongoMemoryId: mongoMemoryId?.toString(),
            text,
            topic,
            sourceType,
            createdAt: new Date().toISOString(),
          },
        },
      ],
    });

    console.log("Memory saved successfully!");

    return id;
  } catch (error) {
    console.error("Error saving memory:", error);
    throw error;
  }
};

// Retrieve a stored memory using its ID
export const getMemoryById = async (id) => {
  try {
    const result = await qdrant.retrieve(COLLECTION_NAME, {
      ids: [id],
      with_payload: true,
      with_vector: false,
    });

    return result;
  } catch (error) {
    console.error("Error retrieving memory:", error);
    throw error;
  }
};

// Search memories belonging to a particular user
export const searchMemories = async (query, userId) => {
  try {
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
              value: userId,
            },
          },
        ],
      },

      with_payload: true,
      with_vector: false,
    });

    return response.points.map((result) => ({
      id: result.id,
      mongoMemoryId: result.payload.mongoMemoryId,
      score: result.score,
      userId: result.payload.userId,
      text: result.payload.text,
      topic: result.payload.topic,
      sourceType: result.payload.sourceType,
      createdAt: result.payload.createdAt,
    }));
  } catch (error) {
    console.error("Semantic search failed:", error);
    throw error;
  }
};
