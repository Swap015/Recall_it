
import qdrant from "../config/qdrant.js";
import { generateEmbedding } from "../ai/embeddings/embeddingService.js";
import Document from "../models/Document.js";

const COLLECTION_NAME = "recallit_knowledge";

export const searchDocuments = async (query, userId, limit = 5) => {
    // Convert search question into a vector
    const queryVector = await generateEmbedding(query);

    if (!Array.isArray(queryVector) || queryVector.length !== 384) {
        throw new Error("Invalid query embedding.");
    }

    // Search similar vectors in Qdrant
    const searchResults = await qdrant.search(COLLECTION_NAME, {
        vector: queryVector,
        limit,
        with_payload: true,
        filter: {
            must: [
                {
                    key: "userId",
                    match: { value: userId.toString() },
                },
                {
                    key: "sourceType",
                    match: { value: "pdf" },
                },
            ],
        },
    });

    // Get document IDs from search results
    const documentIds = [
        ...new Set(
            searchResults.map((result) => result.payload.documentId)
        ),
    ];

    // Fetch document titles from MongoDB
    const documents = await Document.find({
        _id: { $in: documentIds },
        userId,
    }).select("_id title originalFileName");

    const documentMap = new Map(
        documents.map((doc) => [doc._id.toString(), doc])
    );

    // Prepare search results
    return searchResults.map((result) => {
        const payload = result.payload;
        const document = documentMap.get(payload.documentId);

        return {
            text: payload.text,
            score: result.score,
            chunkIndex: payload.chunkIndex,
            pageNumber: payload.pageNumber,
            documentId: payload.documentId,
            documentTitle: document?.title || "Unknown document",
            originalFileName: document?.originalFileName || null,
        };
    });
};
