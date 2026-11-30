import qdrant from "../config/qdrant.js";
import { generateEmbedding } from "../ai/embeddings/embeddingService.js";
import Document from "../models/Document.js";

const COLLECTION_NAME = "recallit_knowledge";

export const searchDocuments = async (query, userId, limit = 5) => {
  // 1. Convert the user's query into an embedding
  const queryVector = await generateEmbedding(query);

  if (!Array.isArray(queryVector) || queryVector.length !== 384) {
    throw new Error("Invalid query embedding.");
  }

  // 2. Search Qdrant using query()
  const searchResults = await qdrant.query(COLLECTION_NAME, {
    query: queryVector,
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

  // 3. Extract unique document IDs
  const documentIds = [
    ...new Set(searchResults.points.map((result) => result.payload.documentId)),
  ];

  // 4. Get document details from MongoDB
  const documents = await Document.find({
    _id: { $in: documentIds },
    userId,
  }).select("_id title originalFileName");

  const documentMap = new Map(
    documents.map((doc) => [doc._id.toString(), doc]),
  );

  // 5. Prepare results
  return searchResults.points.map((result) => {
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
