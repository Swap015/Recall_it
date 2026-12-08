import multer from "multer";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";

const UPLOAD_DIRECTORY = path.resolve("uploads");
const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Create upload directory if it does not exist
mkdirSync(UPLOAD_DIRECTORY, { recursive: true });

// Where uploaded PDFs will be stored
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIRECTORY);
  },

  filename: (req, file, cb) => {
    const uniqueName = `${randomUUID()}.pdf`;

    cb(null, uniqueName);
  },
});

// Validate file type
const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();

  if (file.mimetype === "application/pdf" && extension === ".pdf") {
    return cb(null, true);
  }

  const error = new Error("Only PDF files are allowed.");
  error.code = "INVALID_FILE_TYPE";

  return cb(error);
};

// Configure Multer
const uploadPdf = multer({
  storage,

  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },

  fileFilter,
});

export default uploadPdf;
