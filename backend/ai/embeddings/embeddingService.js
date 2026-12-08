import { pipeline } from "@huggingface/transformers";

const MODEL_NAME = "Xenova/multilingual-e5-small";
const EMBEDDING_SIZE = 384;

let embeddingPipelinePromise = null;

// Load the model once and reuse it across requests.
const getEmbeddingPipeline = async () => {
  if (!embeddingPipelinePromise) {
    embeddingPipelinePromise = pipeline(
      "feature-extraction",
      MODEL_NAME,
    ).catch((error) => {
      // Allow initialization to be retried if loading fails.
      embeddingPipelinePromise = null;

      throw error;
    });
  }

  return embeddingPipelinePromise;
};

// Use "query" for user questions.
// Use "passage" for documents, memories and transcript chunks.
export const generateEmbedding = async (
  text,
  inputType = "query",
) => {
  if (typeof text !== "string" || !text.trim()) {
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

  // Validate embedding dimensions
  if (embedding.length !== EMBEDDING_SIZE) {
    throw new Error(
      `Expected ${EMBEDDING_SIZE} dimensions, received ${embedding.length}`,
    );
  }

  // Validate numerical values
  if (!embedding.every(Number.isFinite)) {
    throw new Error("Embedding contains invalid numerical values.");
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