import Groq from "groq-sdk";
import { searchDocuments } from "./documentSearchService.js";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const MIN_RELEVANCE_SCORE = 0.35;

export const generateRagAnswer = async (question, userId, history = []) => {
  const retrievedChunks = await searchDocuments(question, userId, 5);

  const relevantChunks = retrievedChunks.filter(
    (chunk) => chunk.score >= MIN_RELEVANCE_SCORE,
  );

  const hasSources = relevantChunks.length > 0;

  const context = hasSources
    ? relevantChunks
        .map(
          (chunk, index) => `
SOURCE [${index + 1}]
Document: ${chunk.documentTitle}
Page: ${chunk.pageNumber}
Content:
${chunk.text}
`,
        )
        .join("\n\n")
    : "No relevant information was found in the user's uploaded sources.";

  const conversationHistory = history.map((message) => ({
    role: message.role,
    content: message.content,
  }));

  const systemPrompt = `
  You are RecallIt's personal AI knowledge assistant.
  
  You have access to:
  1. Retrieved content from the user's saved sources.
  2. Your own general knowledge.
  
  STRICT SOURCE RULES:
  
  1. Only say something is present in a source if that source explicitly
     contains or directly explains that information.
  2. Do not infer additional facts, advantages, disadvantages, benefits,
     examples, or explanations from a source.
  3. A source discussing JavaScript does NOT mean it discusses the
     advantages of JavaScript.
  4. Never use general knowledge to fill gaps while pretending it came
     from a document.
  5. Cite only claims directly supported by retrieved source content.
  6. Never invent citations or source references.
  
  ANSWER FORMAT:
  
  If sources contain relevant information:
  ## From your sources
  Explain only what the sources actually support. Add citations like [1].
  
  ## Additional general knowledge
  You may add useful information from your own knowledge.
  Clearly identify it as general knowledge.
  
  If sources do not contain the requested information:
  Start with:
  "I couldn't find this information in your uploaded sources."
  
  Then answer under:
  ## General knowledge
  Provide a helpful answer based on your general knowledge.
  
  If sources contain only part of the answer:
  Clearly explain which part is supported by sources and which part
  is additional general knowledge.
  
  Use simple language. Never misrepresent the origin of information.
  `;

  const response = await groq.chat.completions.create({
    model: "openai/gpt-oss-20b",
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content: systemPrompt,
      },
      ...conversationHistory,
      {
        role: "user",
        content: question,
      },
    ],
  });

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
    answerMode: hasSources ? "source_and_general" : "general_knowledge",
    hasSources,
  };
};
