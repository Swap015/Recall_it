
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

import Document from "../models/Document.js";
import DocumentChunk from "../models/DocumentChunk.js";

import { extractPdfPages } from "../ai/pdf/pdfService.js";
import { chunkPdfPages } from "../ai/pdf/chunkService.js";

import {
    saveDocumentVectors,
    deleteDocumentVectors,
} from "./documentVectorService.js";

export const processPdfDocument = async (file, userId) => {
    let document;
    let savedChunks = [];

    try {
        // 1. Read the uploaded PDF
        const fileBuffer = await readFile(file.path);

        // 2. Create document metadata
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

        // 3. Extract PDF text page by page
        const extractedData = await extractPdfPages(fileBuffer);

        // 4. Divide extracted text into chunks
        const chunks = chunkPdfPages(extractedData.pages);

        if (chunks.length === 0) {
            throw new Error("No readable text found in this PDF.");
        }

        // 5. Prepare MongoDB chunk records
        const chunkRecords = chunks.map((chunk) => ({
            userId,
            documentId: document._id,
            text: chunk.text,
            chunkIndex: chunk.chunkIndex,
            pageNumber: chunk.pageNumber,
            qdrantPointId: randomUUID(),
        }));

        // 6. Save chunks in MongoDB
        savedChunks = await DocumentChunk.insertMany(chunkRecords);

        // 7. Generate embeddings and save vectors in Qdrant
        const vectorResult = await saveDocumentVectors(
            savedChunks,
            document,
            userId
        );

        // 8. Update document status after success
        document.totalPages = extractedData.totalPages;
        document.status = "completed";

        await document.save();

        return {
            document,
            chunks: savedChunks,
            totalVectors: vectorResult.totalVectors,
        };

    } catch (error) {

        console.error("PDF processing failed:", error);

        // 9. Clean up Qdrant vectors if necessary
        try {
            await deleteDocumentVectors(savedChunks);
        } catch (cleanupError) {
            console.error("Qdrant cleanup failed:", cleanupError);
        }

        // 10. Remove MongoDB chunks
        if (document) {
            try {
                await DocumentChunk.deleteMany({
                    documentId: document._id,
                    userId,
                });

                // Mark the document as failed
                document.status = "failed";
                await document.save();

            } catch (cleanupError) {
                console.error("MongoDB cleanup failed:", cleanupError);
            }
        }

        throw error;
    }
};
