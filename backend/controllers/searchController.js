import { searchAllSources } from "../services/unifiedSearchService.js";

export const searchKnowledge = async (req, res) => {
  try {
    const userId = req.user.userId;

    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

    const sourceType = req.query.sourceType || "all";

    const limit = Number(req.query.limit ?? 10);

    // Validate search query
    if (!query) {
      return res.status(400).json({
        success: false,
        message: "Please enter a search query.",
      });
    }

    if (query.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Search query cannot exceed 1000 characters.",
      });
    }

    // Validate source type
    const allowedSources = ["all", "pdf", "memory", "youtube"];

    if (!allowedSources.includes(sourceType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid source type.",
      });
    }

    // Validate result limit
    if (
      (req.query.limit !== undefined && typeof req.query.limit !== "string") ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "Limit must be between 1 and 20.",
      });
    }

    const results = await searchAllSources(query, userId, sourceType, limit);

    return res.status(200).json({
      success: true,
      query,
      sourceType,
      totalResults: results.length,
      results,
    });
  } catch (error) {
    console.error("Unified search error:", {
      name: error.name,
      code: error.code,
      ...(process.env.NODE_ENV !== "production" && {
        message: error.message,
      }),
    });

    return res.status(500).json({
      success: false,
      message: "Failed to search your knowledge.",
    });
  }
};
