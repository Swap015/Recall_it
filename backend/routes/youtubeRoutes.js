import express from "express";
import { addYouTubeVideo } from "../controllers/youtubeController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", authMiddleware, addYouTubeVideo);

export default router;
