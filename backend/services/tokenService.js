import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import RefreshToken from "../models/RefreshToken.js";

const ACCESS_TOKEN_EXPIRY = 15 * 60 * 1000;

const REFRESH_TOKEN_EXPIRY = 7 * 24 * 60 * 60 * 1000;

// ==========================================
// GENERATE ACCESS TOKEN
// ==========================================

export const generateAccessToken = (userId) => {
  return jwt.sign(
    {
      userId: userId.toString(),
      type: "access",
    },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: ACCESS_TOKEN_EXPIRY / 1000,
    },
  );
};

// ==========================================
// GENERATE REFRESH TOKEN
// ==========================================

export const generateRefreshToken = (userId, tokenId) => {
  return jwt.sign(
    {
      userId: userId.toString(),
      type: "refresh",
    },
    process.env.JWT_REFRESH_SECRET,
    {
      algorithm: "HS256",
      expiresIn: REFRESH_TOKEN_EXPIRY / 1000,
      jwtid: tokenId.toString(),
    },
  );
};

// ==========================================
// VERIFY REFRESH TOKEN
// ==========================================

export const verifyRefreshToken = (token) => {
  if (typeof token !== "string" || !token) {
    return null;
  }

  if (!process.env.JWT_REFRESH_SECRET) {
    throw new Error("JWT_REFRESH_SECRET is not configured.");
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET, {
      algorithms: ["HS256"],
    });

    if (
      typeof decoded !== "object" ||
      decoded === null ||
      decoded.type !== "refresh" ||
      !Number.isFinite(decoded.exp) ||
      typeof decoded.userId !== "string" ||
      typeof decoded.jti !== "string" ||
      !mongoose.isObjectIdOrHexString(decoded.userId) ||
      !mongoose.isObjectIdOrHexString(decoded.jti)
    ) {
      return null;
    }

    return decoded;
  } catch (error) {
    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError" ||
      error.name === "NotBeforeError"
    ) {
      return null;
    }

    throw error;
  }
};

// ==========================================
// COOKIE CONFIGURATION
// ==========================================

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
};

// ==========================================
// ISSUE BOTH TOKENS
// ==========================================

export const issueTokens = async (userId, res) => {
  // Generate a unique identity for the refresh token
  const tokenId = new mongoose.Types.ObjectId();

  // Generate access token
  const accessToken = generateAccessToken(userId);

  // Generate refresh token
  const refreshToken = generateRefreshToken(userId, tokenId);

  // Store refresh session in MongoDB
  await RefreshToken.create({
    _id: tokenId,
    userId,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_EXPIRY),
  });

  // Set access token cookie
  res.cookie("accessToken", accessToken, {
    ...cookieOptions,
    maxAge: ACCESS_TOKEN_EXPIRY,
  });

  // Set refresh token cookie
  res.cookie("refreshToken", refreshToken, {
    ...cookieOptions,
    maxAge: REFRESH_TOKEN_EXPIRY,
  });
};

// ==========================================
// REVOKE REFRESH TOKEN
// ==========================================

export const revokeRefreshToken = async (token) => {
  const decoded = verifyRefreshToken(token);

  if (!decoded) {
    return;
  }

  await RefreshToken.deleteOne({
    _id: decoded.jti,
    userId: decoded.userId,
  });
};

// ==========================================
// CLEAR AUTHENTICATION COOKIES
// ==========================================

export const clearAuthCookies = (res) => {
  res.clearCookie("accessToken", cookieOptions);

  res.clearCookie("refreshToken", cookieOptions);
};
