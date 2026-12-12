import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import RefreshToken from "../models/RefreshToken.js";

const ACCESS_TOKEN_EXPIRY = 15 * 60 * 1000;
const REFRESH_TOKEN_EXPIRY = 7 * 24 * 60 * 60 * 1000;

// ==========================================
// GENERATE ACCESS TOKEN
// ==========================================

export const generateAccessToken = (userId) => {
  return jwt.sign({ userId: userId.toString() }, process.env.JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRY / 1000,
  });
};

// ==========================================
// GENERATE REFRESH TOKEN
// ==========================================

export const generateRefreshToken = () => {
  return crypto.randomBytes(48).toString("hex");
};

// ==========================================
// HASH REFRESH TOKEN
// ==========================================

export const hashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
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
  const accessToken = generateAccessToken(userId);

  const refreshToken = generateRefreshToken();

  // Store only hashed refresh token in MongoDB
  await RefreshToken.create({
    userId,
    tokenHash: hashToken(refreshToken),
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
// CLEAR AUTHENTICATION COOKIES
// ==========================================

export const clearAuthCookies = (res) => {
  res.clearCookie("accessToken", cookieOptions);

  res.clearCookie("refreshToken", cookieOptions);
};
