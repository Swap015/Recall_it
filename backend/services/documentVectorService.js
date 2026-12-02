import qdrant from "../config/qdrant.js";
import { generatePassageEmbedding } from "../ai/embeddings/embeddingService.js";

const COLLECTION_NAME = "recallit_knowledge_e5";

const BATCH_SIZE = 10;

export const saveDocumentVectors = async (chunks, document, userId) => {
  // Keep track of vectors successfully inserted.
  // This helps us clean them up if a later batch fails.
  const insertedPointIds = [];

  try {
    // Process chunks in small batches
    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      const batch = chunks.slice(i, i + BATCH_SIZE);

      // Generate embeddings for this batch
      const points = await Promise.all(
        batch.map(async (chunk) => {
          const vector = await generatePassageEmbedding(chunk.text);

          // Our existing embedding model produces 384 dimensions
          if (!Array.isArray(vector) || vector.length !== 384) {
            throw new Error("Invalid embedding vector.");
          }

          return {
            id: chunk.qdrantPointId,

            vector,

            payload: {
              userId: userId.toString(),
              documentId: document._id.toString(),
              mongoChunkId: chunk._id.toString(),

              text: chunk.text,
              chunkIndex: chunk.chunkIndex,
              pageNumber: chunk.pageNumber,

              sourceType: "pdf",
            },
          };
        }),
      );

      // Insert this batch into Qdrant
      await qdrant.upsert(COLLECTION_NAME, {
        wait: true,
        points,
      });

      // Remember successfully inserted point IDs
      insertedPointIds.push(...points.map((point) => point.id));
    }

    return {
      totalVectors: insertedPointIds.length,
    };
  } catch (error) {
    // Remove vectors inserted by earlier successful batches
    if (insertedPointIds.length > 0) {
      try {
        await qdrant.delete(COLLECTION_NAME, {
          wait: true,
          points: insertedPointIds,
        });
      } catch (cleanupError) {
        console.error("Qdrant cleanup failed:", cleanupError);
      }
    }

    throw error;
  }
};

export const deleteDocumentVectors = async (chunks) => {
  const pointIds = chunks.map((chunk) => chunk.qdrantPointId);

  if (pointIds.length === 0) {
    return;
  }

  await qdrant.delete(COLLECTION_NAME, {
    wait: true,
    points: pointIds,
  });
};
