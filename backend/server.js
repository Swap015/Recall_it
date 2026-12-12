import "dotenv/config";

import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";

import qdrant from "./config/qdrant.js";
import { createRecallItCollection } from "./config/createCollection.js";
import { createRecallItIndexes } from "./config/createIndexes.js";

import memoryRoutes from "./routes/memoryRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js";
import youtubeRoutes from "./routes/youtubeRoutes.js";
import searchRoutes from "./routes/searchRoutes.js";

const app = express();

const PORT = process.env.PORT || 5000;

// ==========================================
// VALIDATE ENVIRONMENT VARIABLES
// ==========================================

const requiredEnvVariables = ["CLIENT_URL", "MONGODB_URI", "JWT_SECRET"];

for (const variable of requiredEnvVariables) {
  if (!process.env[variable]) {
    console.error(`Missing environment variable: ${variable}`);
    process.exit(1);
  }
}

const CLIENT_ORIGIN = new URL(process.env.CLIENT_URL).origin;

// ==========================================
// MIDDLEWARE
// ==========================================

app.disable("x-powered-by");

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());

// ==========================================
// CSRF PROTECTION
// ==========================================

app.use("/api", (req, res, next) => {
  // Read-only requests do not modify data
  const safeMethods = ["GET", "HEAD", "OPTIONS"];

  if (safeMethods.includes(req.method)) {
    return next();
  }

  // Verify origin of state-changing requests
  const origin = req.get("origin");

  if (origin !== CLIENT_ORIGIN) {
    return res.status(403).json({
      success: false,
      message: "Request origin is not allowed.",
      code: "INVALID_ORIGIN",
    });
  }

  return next();
});

// ==========================================
// TEST ROUTE
// ==========================================

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to RecallIt API!",
  });
});

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);
app.use("/api/memories", memoryRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/youtube", youtubeRoutes);
app.use("/api/search", searchRoutes);

// ==========================================
// START SERVER
// ==========================================

const startServer = async () => {
  try {
    // Step 1: Connect MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB connected!");

    // Step 2: Connect Qdrant
    await qdrant.getCollections();
    console.log("Qdrant connected!");

    // Step 3: Create collection if needed
    await createRecallItCollection();

    // Step 4: Create payload indexes
    await createRecallItIndexes();

    // Step 5: Start Express server
    app.listen(PORT, () => {
      console.log(`RecallIt running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", {
      name: error.name,
      code: error.code,
    });

    await mongoose.disconnect();

    process.exit(1);
  }
};

startServer();
