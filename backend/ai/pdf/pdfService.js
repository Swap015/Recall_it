import { PDFParse } from "pdf-parse";

export const extractPdfPages = async (fileBuffer) => {
  let parser;

  try {
    // Check whether a file buffer was provided
    if (!fileBuffer || !Buffer.isBuffer(fileBuffer)) {
      throw new Error("Invalid PDF file buffer.");
    }

    // Create PDF parser
    parser = new PDFParse({
      data: fileBuffer,
    });

    // Extract text from every page
    const result = await parser.getText();

    // Prepare page-wise extracted text
    const pages = result.pages.map((page) => ({
      pageNumber: page.num,
      text: page.text.trim(),
    }));

    // Check whether the PDF contains extractable text
    const hasText = pages.some((page) => page.text.length > 0);

    if (!hasText) {
      throw new Error(
        "No readable text found. This PDF may be scanned or image-based.",
      );
    }

    return {
      totalPages: result.total,
      pages,
    };
  } catch (error) {
    console.error("PDF extraction error:", error);
    throw error;
  } finally {
    // Release parser resources
    if (parser) {
      await parser.destroy();
    }
  }
};
