import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";

const authMiddleware = async (req, res, next) => {
  try {
    // 1. Get access token from cookies
    const token = req.cookies?.accessToken;

    // Missing or expired access token cookie
    if (!token || typeof token !== "string") {
      return res.status(401).json({
        success: false,
        message: "Access token is missing or expired.",
        code: "ACCESS_TOKEN_EXPIRED",
      });
    }

    // 2. Check JWT configuration
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured.");
    }

    // 3. Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    // 4. Validate decoded user ID
    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.userId !== "string" ||
      !mongoose.isObjectIdOrHexString(decoded.userId)
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid access token.",
        code: "INVALID_TOKEN",
      });
    }

    // 5. Find user in MongoDB
    const user = await User.findById(decoded.userId).select("_id");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User no longer exists. Please log in again.",
        code: "SESSION_EXPIRED",
      });
    }

    // 6. Attach verified user ID
    req.user = {
      userId: user._id.toString(),
    };

    // 7. Continue to the protected controller
    return next();
  } catch (error) {
    // 8. Access token has expired
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Access token expired.",
        code: "ACCESS_TOKEN_EXPIRED",
      });
    }

    // 9. Invalid or malformed JWT
    if (error.name === "JsonWebTokenError" || error.name === "NotBeforeError") {
      return res.status(401).json({
        success: false,
        message: "Invalid access token.",
        code: "INVALID_TOKEN",
      });
    }

    // 10. Unexpected internal errors
    console.error("Authentication middleware error:", {
      name: error.name,
      code: error.code,
      ...(process.env.NODE_ENV !== "production" && {
        message: error.message,
      }),
    });

    return res.status(500).json({
      success: false,
      message: "Authentication service unavailable.",
    });
  }
};

export default authMiddleware;
