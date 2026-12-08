
import express from "express";

import {
  addYouTubeVideo,
  getUserYouTubeVideos,
  getYouTubeVideoById,
  deleteYouTubeVideo,
} from "../controllers/youtubeController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/", addYouTubeVideo);

router.get("/", getUserYouTubeVideos);

router.get("/:id", getYouTubeVideoById);

router.delete("/:id", deleteYouTubeVideo);

export default router;
