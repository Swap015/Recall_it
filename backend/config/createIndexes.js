import qdrant from "./qdrant.js";

const COLLECTION_NAME = "recallit_knowledge_gemini";

const INDEXES = [
  { field: "userId", type: "keyword" },
  { field: "mongoMemoryId", type: "keyword" },
  { field: "mongoVideoId", type: "keyword" },
  { field: "documentId", type: "keyword" },
  { field: "topic", type: "keyword" },
  { field: "sourceType", type: "keyword" },
  { field: "createdAt", type: "datetime" },
];

export const createRecallItIndexes = async () => {
  try {
    // Get existing collection information
    const collectionInfo = await qdrant.getCollection(COLLECTION_NAME);

    const existingIndexes = collectionInfo.payload_schema ?? {};

    for (const index of INDEXES) {
      const existingIndex = existingIndexes[index.field];

      // Check whether index already exists
      if (existingIndex) {
        // Verify existing index type
        if (existingIndex.data_type !== index.type) {
          throw new Error(
            `Incompatible payload index type for ${index.field}.`,
          );
        }

        continue;
      }

      // Create missing index
      await qdrant.createPayloadIndex(COLLECTION_NAME, {
        field_name: index.field,
        field_schema: index.type,
        wait: true,
      });

      console.log(`${index.field} index created!`);
    }

    console.log("All RecallIt payload indexes are ready!");
  } catch (error) {
    console.error("Payload index initialization failed:", {
      name: error.name,
      code: error.code,
      ...(process.env.NODE_ENV !== "production" && {
        message: error.message,
      }),
    });

    throw error;
  }
};
