import "dotenv/config";

const MODEL = "gemini-embedding-001";
const EMBEDDING_SIZE = 384;

export const generateEmbedding = async (text, inputType = "passage") => {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Valid text is required.");
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  if (!["query", "passage"].includes(inputType)) {
    throw new Error("Invalid embedding input type.");
  }

  const taskType =
    inputType === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT";

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:embedContent`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },

      body: JSON.stringify({
        model: `models/${MODEL}`,

        content: {
          parts: [{ text: text.trim() }],
        },

        taskType,
        outputDimensionality: EMBEDDING_SIZE,
      }),

      signal: AbortSignal.timeout(30000),
    },
  );

  if (!response.ok) {
    throw new Error(`Embedding API failed with status ${response.status}`);
  }

  const data = await response.json();

  const vector = data.embedding?.values;

  if (
    !Array.isArray(vector) ||
    vector.length !== EMBEDDING_SIZE ||
    !vector.every(Number.isFinite)
  ) {
    throw new Error("Invalid embedding vector.");
  }

  // Normalize the embedding
  const magnitude = Math.sqrt(
    vector.reduce((sum, value) => sum + value * value, 0),
  );

  if (!Number.isFinite(magnitude) || magnitude === 0) {
    throw new Error("Invalid embedding magnitude.");
  }

  return vector.map((value) => value / magnitude);
};

export const generateQueryEmbedding = (text) => {
  return generateEmbedding(text, "query");
};

export const generatePassageEmbedding = (text) => {
  return generateEmbedding(text, "passage");
};
