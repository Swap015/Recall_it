import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

import Document from "../models/Document.js";
import DocumentChunk from "../models/DocumentChunk.js";

import { extractPdfPages } from "../ai/pdf/pdfService.js";
import { chunkPdfPages } from "../ai/pdf/chunkService.js";

export const processPdfDocument = async (file, userId) => {
  let document;

  try {
    // 1. Read the uploaded PDF
    const fileBuffer = await readFile(file.path);

    // 2. Create document metadata in MongoDB
    document = await Document.create({
      userId,
      title: path.parse(file.originalname).name,
      originalFileName: file.originalname,
      sourceType: "pdf",
      filePath: file.path,
      fileSize: file.size,
      mimeType: file.mimetype,
      status: "processing",
    });

    // 3. Extract text page by page
    const extractedData = await extractPdfPages(fileBuffer);

    // 4. Divide extracted text into chunks
    const chunks = chunkPdfPages(extractedData.pages);

    if (chunks.length === 0) {
      throw new Error("No readable text found in this PDF.");
    }

    // 5. Prepare chunks for MongoDB
    const chunkRecords = chunks.map((chunk) => ({
      userId,
      documentId: document._id,
      text: chunk.text,
      chunkIndex: chunk.chunkIndex,
      pageNumber: chunk.pageNumber,

      // We'll reuse this ID when inserting the vector into Qdrant
      qdrantPointId: randomUUID(),
    }));

    // 6. Save all chunks in MongoDB
    const savedChunks = await DocumentChunk.insertMany(chunkRecords);

    // 7. Update total page count
    document.totalPages = extractedData.totalPages;
    await document.save();

    return {
      document,
      chunks: savedChunks,
    };
  } catch (error) {
    // Mark the document as failed if processing fails
    if (document) {
      await DocumentChunk.deleteMany({
        documentId: document._id,
      });

      document.status = "failed";
      await document.save();
    }

    throw error;
  }
};
