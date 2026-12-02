
import { pipeline } from "@huggingface/transformers";

const MODEL_NAME = "Xenova/multilingual-e5-small";

let embeddingPipeline = null;

// Load the model once and reuse it.
const getEmbeddingPipeline = async () => {
  if (!embeddingPipeline) {
    embeddingPipeline = await pipeline(
      "feature-extraction",
      MODEL_NAME
    );
  }

  return embeddingPipeline;
};

// Use "query" for user questions.
// Use "passage" for documents, memories and transcript chunks.
export const generateEmbedding = async (text, inputType = "query") => {
  if (!text || typeof text !== "string") {
    throw new Error("Text must be a non-empty string.");
  }

  if (!["query", "passage"].includes(inputType)) {
    throw new Error("Invalid embedding input type.");
  }

  const extractor = await getEmbeddingPipeline();

  const prefixedText = `${inputType}: ${text}`;

  const output = await extractor(prefixedText, {
    pooling: "mean",
    normalize: true,
  });

  const embedding = Array.from(output.data);

  if (embedding.length !== 384) {
    throw new Error(
      `Expected 384 dimensions, received ${embedding.length}`
    );
  }

  return embedding;
};

// Convenience functions to prevent accidentally using
// the wrong prefix.
export const generateQueryEmbedding = (text) => {
  return generateEmbedding(text, "query");
};

export const generatePassageEmbedding = (text) => {
  return generateEmbedding(text, "passage");
};
