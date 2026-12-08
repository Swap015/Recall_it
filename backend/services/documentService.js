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
        // 1. Validate uploaded file
        if (!file?.path || !file?.originalname) {
            throw new Error("Invalid uploaded PDF file.");
        }

        // 2. Read the uploaded PDF
        const fileBuffer = await readFile(file.path);

        // 3. Create document metadata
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

        // 4. Extract PDF text page by page
        const extractedData = await extractPdfPages(fileBuffer);

        // 5. Divide extracted text into chunks
        const chunks = chunkPdfPages(extractedData.pages);

        if (chunks.length === 0) {
            throw new Error("No readable text found in this PDF.");
        }

        // 6. Prepare MongoDB chunk records
        const chunkRecords = chunks.map((chunk) => ({
            userId,
            documentId: document._id,
            text: chunk.text,
            chunkIndex: chunk.chunkIndex,
            pageNumber: chunk.pageNumber,
            qdrantPointId: randomUUID(),
        }));

        // 7. Save chunks in MongoDB
        savedChunks = await DocumentChunk.insertMany(chunkRecords);

        // 8. Generate embeddings and save vectors in Qdrant
        const vectorResult = await saveDocumentVectors(
            savedChunks,
            document,
            userId
        );

        // 9. Update document status after success
        document.totalPages = extractedData.totalPages;
        document.status = "completed";

        await document.save();

        return {
            document,
            chunks: savedChunks,
            totalVectors: vectorResult.totalVectors,
        };

    } catch (error) {

        console.error("PDF processing failed:", {
            name: error.name,
            code: error.code,
            documentId: document?._id?.toString(),
        });

        // 10. Clean up Qdrant vectors
        if (savedChunks.length > 0) {
            try {
                await deleteDocumentVectors(savedChunks);

            } catch (cleanupError) {
                console.error("Qdrant cleanup failed:", {
                    name: cleanupError.name,
                    code: cleanupError.code,
                    documentId: document?._id?.toString(),
                });
            }
        }

        if (document) {

            // 11. Remove MongoDB chunks
            try {
                await DocumentChunk.deleteMany({
                    documentId: document._id,
                    userId,
                });

            } catch (cleanupError) {
                console.error("MongoDB chunk cleanup failed:", {
                    name: cleanupError.name,
                    code: cleanupError.code,
                    documentId: document._id.toString(),
                });
            }

            // 12. Mark the document as failed independently
            try {
                document.status = "failed";

                await document.save();

            } catch (statusError) {
                console.error("Document status update failed:", {
                    name: statusError.name,
                    code: statusError.code,
                    documentId: document._id.toString(),
                });
            }
        }

        // Propagate original error to the controller
        throw error;
    }
};