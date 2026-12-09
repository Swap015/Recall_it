import mongoose from "mongoose";

import qdrant from "../config/qdrant.js";
import Memory from "../models/Memory.js";
import { generateQueryEmbedding } from "../ai/embeddings/embeddingService.js";

const COLLECTION_NAME = "recallit_knowledge_gemini";
const EMBEDDING_SIZE = 384;
const MAX_SEARCH_LIMIT = 50;

export const searchMemorySources = async (
    query,
    userId,
    limit = 5,
    existingVector = null,
) => {
    // 1. Validate user ID
    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new Error("Invalid user ID.");
    }

    // 2. Validate search limit
    if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > MAX_SEARCH_LIMIT
    ) {
        throw new Error("Invalid search limit.");
    }

    // 3. Reuse the embedding if RAG has already generated it
    const queryVector =
        existingVector ?? (await generateQueryEmbedding(query));

    // Validate embedding dimensions and values
    if (
        !Array.isArray(queryVector) ||
        queryVector.length !== EMBEDDING_SIZE ||
        !queryVector.every(Number.isFinite)
    ) {
        throw new Error("Invalid query embedding.");
    }

    // 4. Search memory points belonging to this user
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
            ],

            // Exclude points without a memory ID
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

    // 5. Extract unique and valid MongoDB memory IDs
    const memoryIds = [
        ...new Set(
            points
                .map((point) =>
                    point.payload?.mongoMemoryId?.toString()
                )
                .filter((id) =>
                    mongoose.isObjectIdOrHexString(id)
                ),
        ),
    ];

    if (memoryIds.length === 0) {
        return [];
    }

    // 6. Verify ownership and fetch actual memory records
    const memories = await Memory.find({
        _id: { $in: memoryIds },
        userId,
    })
        .select("_id text topic sourceType createdAt")
        .lean();

    const memoryMap = new Map(
        memories.map((memory) => [
            memory._id.toString(),
            memory,
        ]),
    );

    // 7. Preserve Qdrant's similarity ranking
    return points
        .map((point) => {
            const memoryId =
                point.payload?.mongoMemoryId?.toString();

            const memory = memoryMap.get(memoryId);

            if (!memory) return null;

            if (
                typeof memory.text !== "string" ||
                !memory.text.trim()
            ) {
                return null;
            }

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