import { randomUUID } from "node:crypto";
import Memory from "../models/Memory.js";

import {
    generatePassageEmbedding,
    generateQueryEmbedding,
} from "../ai/embeddings/embeddingService.js";

import qdrant from "../config/qdrant.js";

const COLLECTION_NAME = "recallit_knowledge_gemini";
const EMBEDDING_SIZE = 384;


// ==========================================
// VALIDATE EMBEDDING
// ==========================================

const validateEmbedding = (vector) => {
    if (
        !Array.isArray(vector) ||
        vector.length !== EMBEDDING_SIZE ||
        !vector.every(Number.isFinite)
    ) {
        throw new Error("Invalid embedding vector.");
    }
};


// ==========================================
// SAVE MEMORY
// ==========================================

export const saveMemory = async (
    text,
    userId,
    topic = "General",
    sourceType = "note",
) => {
    let memory = null;

    const qdrantPointId = randomUUID();

    let vectorWriteAttempted = false;

    try {
        // 1. Validate memory text
        if (typeof text !== "string" || !text.trim()) {
            throw new Error("Memory text is required.");
        }

        // 2. Save original memory in MongoDB
        memory = await Memory.create({
            userId,
            text,
            topic,
            sourceType,
            qdrantPointId,
        });

        // 3. Generate and validate embedding
        const vector = await generatePassageEmbedding(text);

        validateEmbedding(vector);

        // 4. Track attempted Qdrant write
        vectorWriteAttempted = true;

        // 5. Save vector in Qdrant
        await qdrant.upsert(COLLECTION_NAME, {
            wait: true,

            points: [
                {
                    id: qdrantPointId,
                    vector,

                    payload: {
                        userId: userId.toString(),
                        mongoMemoryId: memory._id.toString(),
                        text,
                        topic,
                        sourceType,
                        createdAt: memory.createdAt.toISOString(),
                    },
                },
            ],
        });

        return memory;

    } catch (error) {

        // 6. Attempt Qdrant rollback
        if (vectorWriteAttempted) {
            try {
                await qdrant.delete(COLLECTION_NAME, {
                    wait: true,
                    points: [qdrantPointId],
                });

            } catch (cleanupError) {
                console.error("Memory vector rollback failed:", {
                    name: cleanupError.name,
                    code: cleanupError.code,
                    qdrantPointId,
                });
            }
        }

        // 7. Attempt MongoDB rollback independently
        if (memory) {
            try {
                await Memory.deleteOne({
                    _id: memory._id,
                    userId,
                });

            } catch (cleanupError) {
                console.error("MongoDB memory rollback failed:", {
                    name: cleanupError.name,
                    code: cleanupError.code,
                    memoryId: memory._id.toString(),
                });
            }
        }

        throw error;
    }
};


// ==========================================
// SEARCH MEMORIES
// ==========================================

export const searchMemories = async (query, userId) => {

    // 1. Validate search query
    if (typeof query !== "string" || !query.trim()) {
        throw new Error("Search query is required.");
    }

    // 2. Generate query embedding
    const queryVector = await generateQueryEmbedding(query);

    validateEmbedding(queryVector);

    // 3. Search only memory points belonging to this user
    const response = await qdrant.query(COLLECTION_NAME, {
        query: queryVector,
        limit: 5,

        filter: {
            must: [
                {
                    key: "userId",
                    match: {
                        value: userId.toString(),
                    },
                },
            ],

            // Exclude PDF and YouTube chunks
            must_not: [
                {
                    is_empty: {
                        key: "mongoMemoryId",
                    },
                },
            ],
        },

        with_payload: false,
        with_vector: false,
    });

    const points = response.points ?? [];

    if (points.length === 0) {
        return [];
    }

    // 4. Extract Qdrant point IDs
    const pointIds = points.map((point) => point.id);

    // 5. Fetch owned memory records
    const memories = await Memory.find({
        userId,
        qdrantPointId: { $in: pointIds },
    });

    // 6. Create memory lookup map
    const memoryMap = new Map(
        memories.map((memory) => [
            memory.qdrantPointId,
            memory,
        ]),
    );

    // 7. Preserve Qdrant similarity ranking
    return points
        .map((point) => ({
            score: point.score,
            memory: memoryMap.get(point.id),
        }))
        .filter((result) => result.memory);
};


// ==========================================
// DELETE MEMORY
// ==========================================

export const deleteMemory = async (memoryId, userId) => {

    // 1. Verify memory ownership
    const memory = await Memory.findOne({
        _id: memoryId,
        userId,
    });

    if (!memory) {
        return null;
    }

    // 2. Delete Qdrant vector
    await qdrant.delete(COLLECTION_NAME, {
        points: [memory.qdrantPointId],
        wait: true,
    });

    // 3. Delete MongoDB memory
    await Memory.deleteOne({
        _id: memoryId,
        userId,
    });

    return memory;
};


// ==========================================
// UPDATE MEMORY
// ==========================================

export const updateMemory = async (
    memoryId,
    userId,
    updates,
) => {

    // 1. Verify memory ownership
    const memory = await Memory.findOne({
        _id: memoryId,
        userId,
    });

    if (!memory) {
        return null;
    }

    // 2. Preserve original values for rollback
    const originalValues = {
        text: memory.text,
        topic: memory.topic,
        sourceType: memory.sourceType,
    };

    // 3. Prepare updated values
    const updatedText = updates.text ?? memory.text;
    const updatedTopic = updates.topic ?? memory.topic;
    const updatedSourceType =
        updates.sourceType ?? memory.sourceType;

    // 4. Validate updated text
    if (
        typeof updatedText !== "string" ||
        !updatedText.trim()
    ) {
        throw new Error("Memory text is required.");
    }

    // 5. Generate and validate updated embedding
    const vector = await generatePassageEmbedding(updatedText);

    validateEmbedding(vector);

    let vectorWriteAttempted = false;

    try {
        // 6. Update existing Qdrant point
        vectorWriteAttempted = true;

        await qdrant.upsert(COLLECTION_NAME, {
            wait: true,

            points: [
                {
                    id: memory.qdrantPointId,
                    vector,

                    payload: {
                        userId: userId.toString(),
                        mongoMemoryId: memory._id.toString(),
                        text: updatedText,
                        topic: updatedTopic,
                        sourceType: updatedSourceType,
                        createdAt: memory.createdAt.toISOString(),
                    },
                },
            ],
        });

        // 7. Update MongoDB memory
        memory.text = updatedText;
        memory.topic = updatedTopic;
        memory.sourceType = updatedSourceType;

        await memory.save();

        return memory;

    } catch (error) {

        // 8. Attempt to restore the original Qdrant point
        if (vectorWriteAttempted) {
            try {
                // Read current MongoDB state because a failed
                // response does not always mean a failed write.
                const currentMemory = await Memory.findOne({
                    _id: memoryId,
                    userId,
                });

                if (currentMemory) {
                    const restoredVector =
                        await generatePassageEmbedding(
                            currentMemory.text
                        );

                    validateEmbedding(restoredVector);

                    await qdrant.upsert(COLLECTION_NAME, {
                        wait: true,

                        points: [
                            {
                                id: memory.qdrantPointId,
                                vector: restoredVector,

                                payload: {
                                    userId: userId.toString(),
                                    mongoMemoryId:
                                        memory._id.toString(),
                                    text: currentMemory.text,
                                    topic: currentMemory.topic,
                                    sourceType:
                                        currentMemory.sourceType,
                                    createdAt:
                                        currentMemory.createdAt.toISOString(),
                                },
                            },
                        ],
                    });
                }

            } catch (cleanupError) {
                console.error("Memory update recovery failed:", {
                    name: cleanupError.name,
                    code: cleanupError.code,
                    memoryId: memory._id.toString(),
                });
            }
        }

        throw error;
    }
};