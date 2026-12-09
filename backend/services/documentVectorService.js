import qdrant from "../config/qdrant.js";
import { generatePassageEmbedding } from "../ai/embeddings/embeddingService.js";

const COLLECTION_NAME = "recallit_knowledge_gemini";

const BATCH_SIZE = 10;
const EMBEDDING_SIZE = 384;

export const saveDocumentVectors = async (
    chunks,
    document,
    userId
) => {
    // Track all point IDs submitted to Qdrant.
    const attemptedPointIds = [];

    try {
        // Process chunks in small batches
        for (let i = 0; i < chunks.length; i += BATCH_SIZE) {

            const batch = chunks.slice(i, i + BATCH_SIZE);

            // Generate embeddings for this batch
            const points = await Promise.all(
                batch.map(async (chunk) => {

                    const vector = await generatePassageEmbedding(
                        chunk.text
                    );

                    // Validate embedding dimensions and values
                    if (
                        !Array.isArray(vector) ||
                        vector.length !== EMBEDDING_SIZE ||
                        !vector.every(Number.isFinite)
                    ) {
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
                })
            );

            // Track point IDs before sending them to Qdrant
            attemptedPointIds.push(
                ...points.map((point) => point.id)
            );

            // Insert this batch into Qdrant
            await qdrant.upsert(COLLECTION_NAME, {
                wait: true,
                points,
            });
        }

        return {
            totalVectors: attemptedPointIds.length,
        };

    } catch (error) {

        // Attempt to remove all submitted vectors
        if (attemptedPointIds.length > 0) {
            try {
                await qdrant.delete(COLLECTION_NAME, {
                    wait: true,
                    points: attemptedPointIds,
                });

            } catch (cleanupError) {
                console.error("Qdrant cleanup failed:", {
                    name: cleanupError.name,
                    code: cleanupError.code,
                    documentId: document?._id?.toString(),
                });
            }
        }

        // Propagate original error
        throw error;
    }
};

// ==========================================
// DELETE DOCUMENT VECTORS
// ==========================================

export const deleteDocumentVectors = async (chunks) => {

    const pointIds = chunks.map(
        (chunk) => chunk.qdrantPointId
    );

    if (pointIds.length === 0) {
        return;
    }

    await qdrant.delete(COLLECTION_NAME, {
        wait: true,
        points: pointIds,
    });
};