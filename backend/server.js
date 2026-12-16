import "dotenv/config";

import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";

import { createRecallItCollection } from "./config/createCollection.js";

import { createRecallItIndexes } from "./config/createIndexes.js";

import memoryRoutes from "./routes/memoryRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js";
import youtubeRoutes from "./routes/youtubeRoutes.js";
import searchRoutes from "./routes/searchRoutes.js";

// ==========================================
// APPLICATION CONFIGURATION
// ==========================================

const app = express();

const PORT = Number(process.env.PORT || 5000);

const IS_PRODUCTION = process.env.NODE_ENV === "production";

const QDRANT_RETRY_DELAY = 30_000;

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// ==========================================
// VALIDATE ENVIRONMENT VARIABLES
// ==========================================

const requiredEnvVariables = [
  "CLIENT_URL",
  "MONGODB_URI",
  "JWT_SECRET",
  "JWT_REFRESH_SECRET",
];

for (const variable of requiredEnvVariables) {
  if (!process.env[variable]?.trim()) {
    console.error(`Missing environment variable: ${variable}`);

    process.exit(1);
  }
}

// Validate server port

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.error("Invalid server port.");

  process.exit(1);
}

// Access and refresh tokens must use
// different signing secrets.

if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
  console.error("JWT_SECRET and JWT_REFRESH_SECRET must be different.");

  process.exit(1);
}

// ==========================================
// VALIDATE CLIENT URL
// ==========================================

let CLIENT_ORIGIN;

try {
  const clientUrl = new URL(process.env.CLIENT_URL);

  if (
    !["http:", "https:"].includes(clientUrl.protocol) ||
    clientUrl.username ||
    clientUrl.password
  ) {
    throw new Error("Invalid client URL.");
  }

  CLIENT_ORIGIN = clientUrl.origin;
} catch {
  console.error("CLIENT_URL must be a valid HTTP or HTTPS URL.");

  process.exit(1);
}

// ==========================================
// ERROR LOGGING
// ==========================================

const logError = (message, error) => {
  console.error(message, {
    name: error?.name,
    code: error?.code,
  });
};

// ==========================================
// APPLICATION MIDDLEWARE
// ==========================================

app.disable("x-powered-by");

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
  }),
);

app.use(cookieParser());

// ==========================================
// CSRF ORIGIN PROTECTION
// ==========================================

app.use("/api", (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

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
// REQUEST BODY PARSER
// ==========================================

app.use(
  express.json({
    limit: "100kb",
  }),
);

// ==========================================
// QDRANT INITIALIZATION
// ==========================================

let qdrantReady = false;

let qdrantInitializing = false;

let qdrantRetryTimer = null;

const initializeQdrant = async () => {
  // Prevent multiple initialization attempts
  // from running simultaneously.

  if (qdrantReady || qdrantInitializing) {
    return;
  }

  qdrantInitializing = true;

  try {
    // Collection setup already checks
    // the Qdrant connection.

    await createRecallItCollection();

    await createRecallItIndexes();

    qdrantReady = true;

    if (!IS_PRODUCTION) {
      console.info("Qdrant initialized successfully.");
    }
  } catch (error) {
    qdrantReady = false;

    logError("Qdrant initialization failed. Retrying in 30 seconds.", error);

    if (!qdrantRetryTimer) {
      qdrantRetryTimer = setTimeout(() => {
        qdrantRetryTimer = null;

        void initializeQdrant();
      }, QDRANT_RETRY_DELAY);

      qdrantRetryTimer.unref();
    }
  } finally {
    qdrantInitializing = false;
  }
};

// ==========================================
// QDRANT READINESS MIDDLEWARE
// ==========================================

const requireQdrant = (req, res, next) => {
  if (qdrantReady) {
    return next();
  }

  res.set("Retry-After", "30");

  return res.status(503).json({
    success: false,
    message:
      "Search services are temporarily unavailable. Please try again shortly.",
    code: "QDRANT_UNAVAILABLE",
  });
};

// Allow MongoDB-only list requests while
// Qdrant is still initializing.

const requireQdrantExceptList = (req, res, next) => {
  const isListRequest =
    (req.method === "GET" || req.method === "HEAD") && req.path === "/";

  if (isListRequest) {
    return next();
  }

  return requireQdrant(req, res, next);
};

// ==========================================
// ROOT ROUTE
// ==========================================

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Welcome to RecallIt API!",
  });
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/health", (req, res) => {
  const mongoReady = mongoose.connection.readyState === 1;

  return res.status(mongoReady ? 200 : 503).json({
    success: mongoReady,
    status: mongoReady ? "running" : "unavailable",
    searchReady: qdrantReady,
  });
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

// Prevent authentication responses from
// being cached by browsers or proxies.

app.use("/api/auth", (req, res, next) => {
  res.set("Cache-Control", "no-store");

  return next();
});

app.use("/api/auth", authRoutes);

// ==========================================
// APPLICATION ROUTES
// ==========================================

app.use("/api/memories", requireQdrantExceptList, memoryRoutes);

app.use("/api/documents", requireQdrantExceptList, documentRoutes);

app.use("/api/conversations", conversationRoutes);

app.use("/api/youtube", requireQdrantExceptList, youtubeRoutes);

app.use("/api/search", requireQdrant, searchRoutes);

// ==========================================
// ROUTE NOT FOUND
// ==========================================

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "Requested endpoint was not found.",
    code: "ROUTE_NOT_FOUND",
  });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((error, req, res, next) => {
  // Required for responses that have already
  // started streaming to the client.

  if (res.headersSent) {
    return next(error);
  }

  // Invalid JSON body

  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body.",
      code: "INVALID_JSON",
    });
  }

  // Request body exceeds allowed size

  if (error?.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body is too large.",
      code: "PAYLOAD_TOO_LARGE",
    });
  }

  // File upload validation errors

  if (error?.name === "MulterError") {
    const fileTooLarge = error.code === "LIMIT_FILE_SIZE";

    return res.status(fileTooLarge ? 413 : 400).json({
      success: false,
      message: fileTooLarge
        ? "Uploaded file is too large."
        : "Invalid file upload.",
      code: error.code,
    });
  }

  // Preserve other client error status codes
  // without exposing internal error messages.

  const status = error?.status ?? error?.statusCode;

  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return res.status(status).json({
      success: false,
      message: "Unable to process the request.",
      code: "REQUEST_ERROR",
    });
  }

  logError("Unhandled server error.", error);

  return res.status(500).json({
    success: false,
    message: "An unexpected server error occurred.",
    code: "INTERNAL_SERVER_ERROR",
  });
});

// ==========================================
// DATABASE CONNECTION EVENTS
// ==========================================

mongoose.connection.on("error", (error) => {
  logError("MongoDB connection error.", error);
});

// ==========================================
// START SERVER
// ==========================================

const startServer = async () => {
  try {
    // Authentication requires MongoDB.

    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 15000,
    });

    // Start accepting requests immediately
    // after MongoDB connects.

    const server = app.listen(PORT);

    server.once("listening", () => {
      if (!IS_PRODUCTION) {
        console.info(`RecallIt API running on port ${PORT}`);
      }

      // Initialize Qdrant in the background.

      void initializeQdrant();
    });

    server.once("error", async (error) => {
      logError("Unable to start HTTP server.", error);

      try {
        await mongoose.disconnect();
      } catch (disconnectError) {
        logError("MongoDB disconnection failed.", disconnectError);
      }

      process.exit(1);
    });
  } catch (error) {
    logError("Server startup failed.", error);

    try {
      await mongoose.disconnect();
    } catch (disconnectError) {
      logError("MongoDB disconnection failed.", disconnectError);
    }

    process.exit(1);
  }
};

void startServer();
