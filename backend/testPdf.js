import { readFile } from "node:fs/promises";
import { chunkPdfPages } from "./ai/pdf/chunkService.js";
import { extractPdfPages } from "./ai/pdf/pdfService.js";

const testPdf = async () => {
  try {
    // Read the PDF file
    const fileBuffer = await readFile("./sample.pdf");

    // Extract text page by page
    const result = await extractPdfPages(fileBuffer);

    const chunks = chunkPdfPages(result.pages);

    console.log("\nTotal chunks:", chunks.length);

    chunks.slice(0, 5).forEach((chunk) => {
      console.log("\n--------------------");
      console.log("Chunk index:", chunk.chunkIndex);
      console.log("Page number:", chunk.pageNumber);
      console.log("Text:", chunk.text.slice(0, 200));
    });

    console.log("Total pages:", result.totalPages);

    result.pages.forEach((page) => {
      console.log(`\n--- Page ${page.pageNumber} ---`);
      console.log(page.text.slice(0, 500));
    });
  } catch (error) {
    console.error("PDF test failed:", error.message);
  }
};

testPdf();
