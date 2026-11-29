import { open, unlink } from "node:fs/promises";

const validatePdf = async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Please upload a PDF file.",
    });
  }

  let fileHandle;

  try {
    // Open the uploaded file
    fileHandle = await open(req.file.path, "r");

    // Read only the first 5 bytes
    const header = Buffer.alloc(5);

    const { bytesRead } = await fileHandle.read(header, 0, 5, 0);

    const isPdf = bytesRead === 5 && header.toString("ascii") === "%PDF-";

    if (!isPdf) {
      await fileHandle.close();
      fileHandle = null;

      // Remove the invalid uploaded file
      await unlink(req.file.path);

      return res.status(400).json({
        success: false,
        message: "Invalid PDF file.",
      });
    }

    // File passed validation
    next();
  } catch (error) {
    console.error("PDF validation error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to validate PDF file.",
    });
  } finally {
    if (fileHandle) {
      await fileHandle.close();
    }
  }
};

export default validatePdf;
