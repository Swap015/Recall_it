import mongoose from "mongoose";

const videoChunkSchema = new mongoose.Schema(
  {
    videoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "YouTubeVideo",
      required: true,
      index: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    text: {
      type: String,
      required: true,
    },

    chunkIndex: {
      type: Number,
      required: true,
    },

    startTime: {
      type: Number,
      required: true,
    },

    endTime: {
      type: Number,
      required: true,
    },
    qdrantPointId: {
        type: String,
        required: true,
        unique: true,
      },
  },
  { timestamps: true },
);

videoChunkSchema.index({ videoId: 1, chunkIndex: 1 }, { unique: true });


export default mongoose.model("VideoChunk", videoChunkSchema);;
