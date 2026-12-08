import { PDFParse } from "pdf-parse";

export const extractPdfPages = async (fileBuffer) => {
  let parser;
  let extractionFailed = false;

  try {
    // Validate file buffer
    if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) {
      throw new Error("Invalid PDF file buffer.");
    }

    // Create PDF parser
    parser = new PDFParse({
      data: fileBuffer,
    });

    // Extract text from every page
    const result = await parser.getText();

    // Validate parser response
    if (!Array.isArray(result?.pages)) {
      throw new Error("Invalid PDF extraction result.");
    }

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
    extractionFailed = true;

    // Let the PDF processing service handle the error
    throw error;
  } finally {
    // Release parser resources
    if (parser) {
      try {
        await parser.destroy();
      } catch (error) {
        // Propagate cleanup failure if extraction succeeded
        if (!extractionFailed) {
          throw error;
        }

        // Preserve the original extraction error
        console.error("PDF parser cleanup failed:", {
          name: error.name,
          code: error.code,
          ...(process.env.NODE_ENV !== "production" && {
            message: error.message,
          }),
        });
      }
    }
  }
};
