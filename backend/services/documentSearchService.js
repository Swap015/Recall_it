import qdrant from "../config/qdrant.js";
import { generateEmbedding } from "../ai/embeddings/embeddingService.js";
import Document from "../models/Document.js";

const COLLECTION_NAME = "recallit_knowledge";

export const searchDocuments = async (
  query,
  userId,
  limit = 5,
  existingVector = null,
) => {
  // Reuse an existing embedding when provided.
  const queryVector = existingVector ?? (await generateEmbedding(query));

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
        {
          key: "sourceType",
          match: { value: "pdf" },
        },
      ],
    },
  });

  const points = searchResults.points ?? [];

  if (points.length === 0) {
    return [];
  }

  // Extract unique document IDs.
  const documentIds = [
    ...new Set(
      points.map((point) => point.payload?.documentId).filter(Boolean),
    ),
  ];

  // Fetch only documents owned by this user.
  const documents = await Document.find({
    _id: { $in: documentIds },
    userId,
  }).select("_id title originalFileName");

  const documentMap = new Map(
    documents.map((doc) => [doc._id.toString(), doc]),
  );

  return points
    .map((result) => {
      const payload = result.payload;
      const document = documentMap.get(payload.documentId?.toString());

      // Ignore points whose document record is missing.
      if (!document) return null;

      return {
        score: result.score,
        text: payload.text,
        chunkIndex: payload.chunkIndex,
        pageNumber: payload.pageNumber,
        documentId: document._id.toString(),
        documentTitle: document.title,
        originalFileName: document.originalFileName || null,
      };
    })
    .filter(Boolean);
};
