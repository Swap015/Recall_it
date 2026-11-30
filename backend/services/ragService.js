import Groq from "groq-sdk";
import { searchDocuments } from "./documentSearchService.js";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

// Initial threshold. We'll tune this using actual search scores.
const MIN_RELEVANCE_SCORE = 0.35;

export const generateRagAnswer = async (question, userId) => {
  // 1. Retrieve relevant PDF chunks from Qdrant
  const retrievedChunks = await searchDocuments(question, userId, 5);

  // 2. Keep only chunks that pass our relevance threshold
  const relevantChunks = retrievedChunks.filter(
    (chunk) => chunk.score >= MIN_RELEVANCE_SCORE,
  );

  console.log(
    "Retrieved scores:",
    retrievedChunks.map((chunk) => ({
      title: chunk.documentTitle,
      page: chunk.pageNumber,
      score: chunk.score,
    })),
  );

  console.log("Relevant chunks:", relevantChunks.length);

  // 3. If no relevant content exists, don't call Groq
  if (relevantChunks.length === 0) {
    return {
      answer: "I couldn't find relevant information in your uploaded PDFs.",
      sources: [],
    };
  }

  // 4. Prepare context for Groq
  const context = relevantChunks
    .map(
      (chunk, index) => `
SOURCE [${index + 1}]
Document: ${chunk.documentTitle}
Page: ${chunk.pageNumber}
Content:
${chunk.text}
`,
    )
    .join("\n\n");

  // 5. Generate an answer using retrieved context only
  const response = await groq.chat.completions.create({
    model: "openai/gpt-oss-20b",
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content: `
You are RecallIt's personal knowledge assistant.

Answer using ONLY the provided PDF sources.

Rules:
1. Do not use outside knowledge.
2. Do not invent facts or examples.
3. If the sources do not answer the question, say:
   "I couldn't find this information in your uploaded PDFs."
4. Explain information in simple language without changing its meaning.
5. Cite sources near the claims they support using [1], [2], etc.
6. Only use source numbers actually provided.
7. If you provide an illustrative example that is not in the sources,
   clearly label it as an additional example, not PDF content.
                `,
      },
      {
        role: "user",
        content: `
QUESTION:
${question}

PDF SOURCES:
${context}

Answer using these sources only.
                `,
      },
    ],
  });

  // 6. Return citations from actual retrieved documents
  const sources = relevantChunks.map((chunk, index) => ({
    sourceNumber: index + 1,
    documentId: chunk.documentId,
    documentTitle: chunk.documentTitle,
    pageNumber: chunk.pageNumber,
    chunkIndex: chunk.chunkIndex,
  }));

  return {
    answer: response.choices[0].message.content,
    sources,
  };
};
