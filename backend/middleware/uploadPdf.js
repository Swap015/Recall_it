
import multer from "multer";
import path from "node:path";
import { randomUUID } from "node:crypto";

// Where uploaded PDFs will be stored
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "uploads/");
    },

    filename: (req, file, cb) => {
        const uniqueName = `${randomUUID()}.pdf`;

        cb(null, uniqueName);
    },
});

// Validate file type
const fileFilter = (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (
        file.mimetype === "application/pdf" &&
        extension === ".pdf"
    ) {
        cb(null, true);
    } else {
        cb(new Error("Only PDF files are allowed."));
    }
};

// Configure Multer
const uploadPdf = multer({
    storage,

    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB
        files: 1,
    },

    fileFilter,
});

export default uploadPdf;
