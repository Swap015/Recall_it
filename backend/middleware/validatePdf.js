import { open, unlink } from "node:fs/promises";

// Controlled error logging
const logError = (label, error) => {
  console.error(label, {
    name: error.name,
    code: error.code,
    ...(process.env.NODE_ENV !== "production" && {
      message: error.message,
    }),
  });
};

// Remove invalid or failed uploads
const cleanupFile = async (filePath) => {
  if (!filePath) return;

  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      logError("PDF cleanup error:", error);
    }
  }
};

const validatePdf = async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Please upload a PDF file.",
    });
  }

  try {
    // Open the uploaded file
    const fileHandle = await open(req.file.path, "r");

    let isPdf = false;

    try {
      // Read only the first 5 bytes
      const header = Buffer.alloc(5);

      const { bytesRead } = await fileHandle.read(header, 0, 5, 0);

      isPdf = bytesRead === 5 && header.equals(Buffer.from("%PDF-"));
    } finally {
      // Close file before continuing
      await fileHandle.close();
    }

    // Remove invalid PDF
    if (!isPdf) {
      await cleanupFile(req.file.path);

      return res.status(400).json({
        success: false,
        message: "Invalid PDF file.",
      });
    }
  } catch (error) {
    logError("PDF validation error:", error);

    // Remove failed upload
    await cleanupFile(req.file.path);

    return res.status(500).json({
      success: false,
      message: "Unable to validate PDF file.",
    });
  }

  // Continue only after successful validation
  // and closing the file handle
  return next();
};

export default validatePdf;
