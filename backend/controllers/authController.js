import bcrypt from "bcrypt";

import User from "../models/User.js";
import RefreshToken from "../models/RefreshToken.js";

import {
  issueTokens,
  verifyRefreshToken,
  revokeRefreshToken,
  clearAuthCookies,
} from "../services/tokenService.js";

// ==========================================
// CONFIGURATION
// ==========================================

const BCRYPT_SALT_ROUNDS = 10;

const MIN_PASSWORD_LENGTH = 8;

const MAX_PASSWORD_BYTES = 72;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ==========================================
// HELPER FUNCTIONS
// ==========================================

// Return only public user information.

const formatUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
});

// Log unexpected errors without exposing
// passwords, tokens or database details.

const logAuthError = (message, error) => {
  console.error(message, {
    name: error?.name,
    code: error?.code,
    message: error?.message,
    stack: error?.stack,
  });
};

// Standard authentication error response.

const sendError = (res, status, message, code) => {
  return res.status(status).json({
    success: false,
    message,
    ...(code && { code }),
  });
};

// Expired or unavailable refresh session.

const sendSessionExpired = (
  res,
  message = "Session expired. Please log in again.",
) => {
  return sendError(res, 401, message, "SESSION_EXPIRED");
};

// ==========================================
// REGISTER USER
// ==========================================

export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body ?? {};

    // 1. Validate required fields

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return sendError(res, 400, "All fields are required.");
    }

    // 2. Normalize user input

    const normalizedName = name.trim();

    const normalizedEmail = email.trim().toLowerCase();

    // 3. Validate email

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return sendError(res, 400, "Please enter a valid email address.");
    }

    // 4. Validate minimum password length

    if (password.length < MIN_PASSWORD_LENGTH) {
      return sendError(
        res,
        400,
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      );
    }

    // 5. Validate bcrypt password byte limit

    if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
      return sendError(res, 400, "Password is too long.");
    }

    // 6. Check whether email already exists

    const existingUser = await User.exists({
      email: normalizedEmail,
    });

    if (existingUser) {
      return sendError(res, 409, "Email already registered.");
    }

    // 7. Hash password

    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    // 8. Create user

    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
    });

    // 9. Send response

    return res.status(201).json({
      success: true,
      message: "User registered successfully!",
      user: formatUser(user),
    });
  } catch (error) {
    // Handle simultaneous registrations
    // using the same email.

    if (error?.code === 11000) {
      return sendError(res, 409, "Email already registered.");
    }

    // Mongoose schema validation failure

    if (error?.name === "ValidationError") {
      return sendError(res, 400, "Invalid registration details.");
    }

    logAuthError("Registration failed.", error);

    return sendError(res, 500, "Registration failed. Please try again.");
  }
};

// ==========================================
// LOGIN USER
// ==========================================

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    // 1. Validate required fields

    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return sendError(res, 400, "Email and password are required.");
    }

    // 2. Normalize email

    const normalizedEmail = email.trim().toLowerCase();

    // 3. Validate credentials format

    if (
      !EMAIL_REGEX.test(normalizedEmail) ||
      Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES
    ) {
      return sendError(res, 401, "Invalid email or password.");
    }

    // 4. Find user and explicitly select password

    const user = await User.findOne({
      email: normalizedEmail,
    })
      .select("_id name email password")
      .lean();

    if (!user) {
      return sendError(res, 401, "Invalid email or password.");
    }

    // 5. Verify password
    console.log("User found:", !!user);
    console.log("Input password exists:", !!password);
    console.log("Hashed password exists:", !!user.password);
    console.log("Password type:", typeof user.password);

    const isPasswordCorrect = await bcrypt.compare(password, user.password);

    if (!isPasswordCorrect) {
      return sendError(res, 401, "Invalid email or password.");
    }

    // 6. Revoke the previous browser session

    const previousRefreshToken = req.cookies?.refreshToken;

    if (typeof previousRefreshToken === "string" && previousRefreshToken) {
      await revokeRefreshToken(previousRefreshToken);
    }

    // 7. Issue access and refresh tokens

    await issueTokens(user._id, res);

    // 8. Return user details directly so the
    // frontend can update authentication state.

    return res.status(200).json({
      success: true,
      message: "Login successful!",
      user: formatUser(user),
    });
  } catch (error) {
    logAuthError("Login failed.", error);

    return sendError(res, 500, "Login failed. Please try again.");
  }
};

// ==========================================
// GET CURRENT USER
// ==========================================

export const getCurrentUser = (req, res) => {
  // The authentication middleware has already
  // verified the token and fetched user details.

  if (!req.user?.userId) {
    return sendSessionExpired(res);
  }

  const { userId, name, email } = req.user;

  return res.status(200).json({
    success: true,
    user: {
      id: userId,
      name,
      email,
    },
  });
};

// ==========================================
// REFRESH ACCESS TOKEN
// ==========================================

export const refreshAccessToken = async (req, res) => {
  try {
    // 1. Read refresh token from HTTP-only cookie

    const refreshToken = req.cookies?.refreshToken;

    if (typeof refreshToken !== "string" || !refreshToken) {
      return sendSessionExpired(res, "Refresh token is missing.");
    }

    // 2. Verify refresh token

    const decoded = verifyRefreshToken(refreshToken);

    if (!decoded) {
      clearAuthCookies(res);

      return sendSessionExpired(res, "Invalid or expired refresh token.");
    }

    // 3. Verify that the user still exists

    const user = await User.exists({
      _id: decoded.userId,
    });

    if (!user) {
      await revokeRefreshToken(refreshToken);

      clearAuthCookies(res);

      return sendSessionExpired(res, "User no longer exists.");
    }

    // 4. Atomically consume the existing
    // refresh session.

    const storedToken = await RefreshToken.findOneAndDelete({
      _id: decoded.jti,
      userId: decoded.userId,
      expiresAt: {
        $gt: new Date(),
      },
    })
      .select("_id")
      .lean();

    if (!storedToken) {
      // Do not clear cookies here. Another
      // concurrent request may already have
      // rotated this refresh token.

      return sendSessionExpired(
        res,
        "Refresh token expired or already revoked.",
      );
    }

    // 5. Issue a new token pair

    await issueTokens(user._id, res);

    // 6. Send success response

    return res.status(200).json({
      success: true,
      message: "Session renewed successfully.",
    });
  } catch (error) {
    // Support token services that throw
    // verification errors.

    if (
      error?.name === "TokenExpiredError" ||
      error?.name === "JsonWebTokenError" ||
      error?.name === "NotBeforeError"
    ) {
      clearAuthCookies(res);

      return sendSessionExpired(res, "Invalid or expired refresh token.");
    }

    logAuthError("Token refresh failed.", error);

    return sendError(res, 500, "Unable to renew session.");
  }
};

// ==========================================
// LOGOUT USER
// ==========================================

export const logoutUser = async (req, res) => {
  try {
    // 1. Read refresh token

    const refreshToken = req.cookies?.refreshToken;

    // 2. Revoke the stored refresh session

    if (typeof refreshToken === "string" && refreshToken) {
      await revokeRefreshToken(refreshToken);
    }

    // 3. Clear authentication cookies

    clearAuthCookies(res);

    // 4. Send success response

    return res.status(200).json({
      success: true,
      message: "Logged out successfully!",
    });
  } catch (error) {
    logAuthError("Logout failed.", error);

    return sendError(res, 500, "Logout failed. Please try again.");
  }
};
