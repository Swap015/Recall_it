import qdrant from "./qdrant.js";

const COLLECTION_NAME = "recallit_knowledge_gemini";
const EMBEDDING_SIZE = 384;
const DISTANCE_METRIC = "Cosine";

export const createRecallItCollection = async () => {
  try {
    // Check whether collection already exists
    const collections = await qdrant.getCollections();

    const exists = collections.collections.some(
      (collection) => collection.name === COLLECTION_NAME,
    );

    if (exists) {
      // Verify existing collection configuration
      const collectionInfo = await qdrant.getCollection(
        COLLECTION_NAME,
      );

      const vectorConfig =
        collectionInfo.config.params.vectors;

      if (
        vectorConfig?.size !== EMBEDDING_SIZE ||
        vectorConfig?.distance !== DISTANCE_METRIC
      ) {
        throw new Error(
          "Existing Qdrant collection has an incompatible vector configuration.",
        );
      }

      console.log(
        "RecallIt collection already exists and is configured correctly.",
      );

      return;
    }

    // Create collection
    await qdrant.createCollection(COLLECTION_NAME, {
      vectors: {
        size: EMBEDDING_SIZE,
        distance: DISTANCE_METRIC,
      },
    });

    console.log(
      "RecallIt collection created successfully!",
    );

  } catch (error) {
    console.error("Collection initialization failed:", {
      name: error.name,
      code: error.code,
      ...(process.env.NODE_ENV !== "production" && {
        message: error.message,
      }),
    });

    throw error;
  }
};