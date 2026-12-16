import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import User from "../models/User.js";

// ==========================================
// AUTHENTICATION RESPONSE HELPERS
// ==========================================

// Missing or expired access token.
//
// If a refresh token exists, the frontend
// can attempt to renew the session.

const handleExpiredAccessToken = (req, res) => {
  const refreshToken = req.cookies?.refreshToken;

  const hasRefreshToken =
    typeof refreshToken === "string" && refreshToken.trim().length > 0;

  if (hasRefreshToken) {
    return res.status(401).json({
      success: false,
      message: "Access token is missing or expired.",
      code: "ACCESS_TOKEN_EXPIRED",
    });
  }

  return res.status(401).json({
    success: false,
    message: "Please log in to continue.",
    code: "SESSION_EXPIRED",
  });
};

// Invalid or malformed access token.

const handleInvalidAccessToken = (res) => {
  return res.status(401).json({
    success: false,
    message: "Invalid access token.",
    code: "INVALID_TOKEN",
  });
};

// ==========================================
// AUTHENTICATION MIDDLEWARE
// ==========================================

const authMiddleware = async (req, res, next) => {
  try {
    // 1. Read access token from HTTP-only cookie

    const accessToken = req.cookies?.accessToken;

    if (typeof accessToken !== "string" || !accessToken.trim()) {
      return handleExpiredAccessToken(req, res);
    }

    // 2. Validate JWT configuration

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret?.trim()) {
      throw new Error("JWT signing secret is unavailable.");
    }

    // 3. Verify access token signature
    // and expiration

    const decoded = jwt.verify(accessToken, jwtSecret, {
      algorithms: ["HS256"],
    });

    // 4. Validate the decoded JWT payload

    if (
      typeof decoded !== "object" ||
      decoded === null ||
      decoded.type !== "access" ||
      typeof decoded.userId !== "string" ||
      !mongoose.isObjectIdOrHexString(decoded.userId) ||
      typeof decoded.exp !== "number" ||
      !Number.isFinite(decoded.exp)
    ) {
      return handleInvalidAccessToken(res);
    }

    // 5. Determine which user fields are
    // required for the current request.

    const isAuthRoute = req.baseUrl.toLowerCase() === "/api/auth";

    const selectedFields = isAuthRoute ? "_id name email" : "_id";

    // 6. Verify the user still exists

    const user = await User.findById(decoded.userId)
      .select(selectedFields)
      .lean();

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User no longer exists. Please log in again.",
        code: "SESSION_EXPIRED",
      });
    }

    // 7. Attach verified user information
    // to the request.

    req.user = {
      userId: user._id.toString(),
    };

    // The current-user endpoint can reuse
    // these details without another query.

    if (isAuthRoute) {
      req.user.name = user.name;
      req.user.email = user.email;
    }

    // 8. Continue to the protected controller

    return next();
  } catch (error) {
    // Access token expired

    if (error?.name === "TokenExpiredError") {
      return handleExpiredAccessToken(req, res);
    }

    // Invalid signature, malformed JWT
    // or token that is not yet active

    if (
      error?.name === "JsonWebTokenError" ||
      error?.name === "NotBeforeError"
    ) {
      return handleInvalidAccessToken(res);
    }

    // Unexpected authentication service error

    console.error("Authentication middleware failed.", {
      name: error?.name,
      code: error?.code,
    });

    return res.status(500).json({
      success: false,
      message: "Authentication service unavailable.",
      code: "AUTH_SERVICE_ERROR",
    });
  }
};

export default authMiddleware;
