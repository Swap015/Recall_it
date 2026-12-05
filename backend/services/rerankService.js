import Groq from "groq-sdk";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const RERANK_MODEL = "openai/gpt-oss-20b";

// Select the most relevant chunks for the user's question.
export const rerankChunks = async (question, chunks, limit = 8) => {
  if (!chunks.length) return [];

  // Already have fewer chunks than the required limit.
  if (chunks.length <= limit) {
    return [...chunks].sort((a, b) => b.score - a.score);
  }

  // Give every chunk a temporary ID.
  const candidates = chunks.map((chunk, index) => ({
    id: index + 1,
    sourceType: chunk.sourceType,
    title:
      chunk.videoTitle ||
      chunk.documentTitle ||
      chunk.topic ||
      "Unknown source",
    content: chunk.text.slice(0, 1200),
  }));

  try {
    const response = await groq.chat.completions.create({
      model: RERANK_MODEL,
      temperature: 0,
      response_format: {
        type: "json_object",
      },
      messages: [
        {
          role: "system",
          content: `
You are a strict retrieval relevance evaluator.

Your task is to select the most useful source chunks
for answering the user's question.

RULES:
1. Select chunks that directly explain or answer the question.
2. Prefer chunks containing definitions, explanations,
   examples, or relevant details.
3. Do not select chunks merely because they mention
   the same keywords.
4. Reject chunks that are only loosely related.
5. Evaluate the actual content of each chunk.
6. Do not use your own general knowledge to judge
   what a chunk says.
7. Never invent chunk IDs.
8. Return at most the requested number of chunk IDs.
9. If fewer chunks are relevant, return fewer IDs.
10. Rank the selected chunks from most relevant to least relevant.

Return valid JSON only in this format:

{
  "rankedIds": [3, 1, 5]
}
  `,
        },
        {
          role: "user",
          content: JSON.stringify({
            question,
            maximumResults: limit,
            candidates,
          }),
        },
      ],
    });

    const content = response.choices[0]?.message?.content;

    if (!content) {
      throw new Error("Reranker returned an empty response.");
    }

    const result = JSON.parse(content);
    const rankedIds = result.rankedIds;

    if (!Array.isArray(rankedIds)) {
      throw new Error("Invalid reranker response.");
    }

    // Convert the returned IDs back into the original chunks.
    const chunkMap = new Map(chunks.map((chunk, index) => [index + 1, chunk]));

    const selectedChunks = [];
    const usedIds = new Set();

    for (const id of rankedIds) {
      if (
        Number.isInteger(id) &&
        chunkMap.has(id) &&
        !usedIds.has(id) &&
        selectedChunks.length < limit
      ) {
        selectedChunks.push(chunkMap.get(id));
        usedIds.add(id);
      }
    }

    if (!selectedChunks.length) {
      throw new Error("Reranker did not select valid chunks.");
    }

    console.log("Reranked chunk IDs:", rankedIds);

    return selectedChunks;
  } catch (error) {
    console.error("Reranking failed. Using similarity ranking:", error.message);

    // Keep the existing retrieval pipeline working if reranking fails.
    return [...chunks].sort((a, b) => b.score - a.score).slice(0, limit);
  }
};
