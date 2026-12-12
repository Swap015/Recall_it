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
// REGISTER USER
// ==========================================

export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body ?? {};

    // 1. Validate input
    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    // 2. Validate password
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters.",
      });
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        success: false,
        message: "Password is too long.",
      });
    }

    // 3. Normalize and validate email
    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    // 4. Check whether user already exists
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered.",
      });
    }

    // 5. Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 6. Create user
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    // 7. Send response
    return res.status(201).json({
      success: true,
      message: "User registered successfully!",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Registration error:", {
      name: error.name,
      code: error.code,
    });

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Registration failed.",
    });
  }
};

// ==========================================
// LOGIN USER
// ==========================================

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    // 1. Validate input
    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    // 2. Find user
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // 3. Compare password
    const isPasswordCorrect = await bcrypt.compare(password, user.password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // 4. Revoke previous refresh token from browser
    await revokeRefreshToken(req.cookies?.refreshToken);

    // 5. Generate access JWT and refresh JWT
    await issueTokens(user._id, res);

    // 6. Send response
    return res.status(200).json({
      success: true,
      message: "Login successful!",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", {
      name: error.name,
      code: error.code,
      ...(process.env.NODE_ENV !== "production" && {
        message: error.message,
      }),
    });

    return res.status(500).json({
      success: false,
      message: "Login failed.",
    });
  }
};

// ==========================================
// GET CURRENT USER
// ==========================================

export const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("_id name email");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Get current user error:", {
      name: error.name,
      code: error.code,
    });

    return res.status(500).json({
      success: false,
      message: "Failed to fetch user.",
    });
  }
};

// ==========================================
// REFRESH ACCESS TOKEN
// ==========================================

export const refreshAccessToken = async (req, res) => {
  try {
    // 1. Get refresh token from cookie
    const refreshToken = req.cookies?.refreshToken;

    if (typeof refreshToken !== "string" || !refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token is missing.",
        code: "SESSION_EXPIRED",
      });
    }

    // 2. Verify refresh JWT
    const decoded = verifyRefreshToken(refreshToken);

    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired refresh token.",
        code: "SESSION_EXPIRED",
      });
    }

    // 3. Verify that the user still exists
    const user = await User.findById(decoded.userId).select("_id");

    if (!user) {
      await revokeRefreshToken(refreshToken);

      clearAuthCookies(res);

      return res.status(401).json({
        success: false,
        message: "User no longer exists.",
        code: "SESSION_EXPIRED",
      });
    }

    // 4. Find and consume old refresh session
    const storedToken = await RefreshToken.findOneAndDelete({
      _id: decoded.jti,
      userId: decoded.userId,
      expiresAt: {
        $gt: new Date(),
      },
    });

    if (!storedToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token expired or already revoked.",
        code: "SESSION_EXPIRED",
      });
    }

    // 5. Generate new access and refresh JWTs
    await issueTokens(user._id, res);

    // 6. Send response
    return res.status(200).json({
      success: true,
      message: "Session renewed successfully.",
    });
  } catch (error) {
    console.error("Token refresh failed:", {
      name: error.name,
      code: error.code,
    });

    return res.status(500).json({
      success: false,
      message: "Unable to renew session.",
    });
  }
};

// ==========================================
// LOGOUT USER
// ==========================================

export const logoutUser = async (req, res) => {
  try {
    // 1. Get refresh token
    const refreshToken = req.cookies?.refreshToken;

    // 2. Revoke refresh session from MongoDB
    await revokeRefreshToken(refreshToken);

    // 3. Clear both authentication cookies
    clearAuthCookies(res);

    // 4. Send response
    return res.status(200).json({
      success: true,
      message: "Logged out successfully!",
    });
  } catch (error) {
    console.error("Logout error:", {
      name: error.name,
      code: error.code,
    });

    return res.status(500).json({
      success: false,
      message: "Logout failed.",
    });
  }
};
