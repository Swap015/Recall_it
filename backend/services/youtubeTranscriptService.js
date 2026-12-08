import { fetchTranscript } from "youtube-transcript-plus";

const TRANSCRIPT_TIMEOUT = 30000;

// Extract and validate the YouTube video ID.
export const extractVideoId = (input) => {
  try {
    // 1. Validate input.
    if (typeof input !== "string" || !input.trim()) {
      throw new Error("YouTube URL is required.");
    }

    const url = new URL(input.trim());

    // 2. Allow only HTTP and HTTPS protocols.
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("Invalid YouTube URL protocol.");
    }

    let videoId = null;

    // 3. Extract video ID from supported URL formats.
    if (url.hostname === "youtu.be") {
      videoId = url.pathname.split("/")[1];
    } else if (
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)
    ) {
      if (url.pathname === "/watch") {
        videoId = url.searchParams.get("v");
      } else {
        const parts = url.pathname.split("/");

        const typeIndex = parts.findIndex((part) =>
          ["shorts", "embed", "live"].includes(part),
        );

        if (typeIndex !== -1) {
          videoId = parts[typeIndex + 1];
        }
      }
    }

    // 4. Validate YouTube video ID.
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      throw new Error("Invalid YouTube URL.");
    }

    return videoId;
  } catch {
    throw new Error("Please provide a valid YouTube URL.");
  }
};

// Fetch transcript and preserve original timestamps.
export const getYouTubeTranscript = async (videoUrl) => {
  // 1. Extract video ID.
  const videoId = extractVideoId(videoUrl);

  // 2. Fetch transcript and video metadata.
  const result = await fetchTranscript(videoId, {
    videoDetails: true,
    retries: 2,
    retryDelay: 1000,
    signal: AbortSignal.timeout(TRANSCRIPT_TIMEOUT),
  });

  // 3. Validate transcript response.
  if (!Array.isArray(result?.segments) || result.segments.length === 0) {
    throw new Error("No transcript available for this video.");
  }

  // 4. Validate video metadata.
  const videoDetails = result.videoDetails;

  if (
    !videoDetails ||
    typeof videoDetails.title !== "string" ||
    !videoDetails.title.trim() ||
    typeof videoDetails.author !== "string" ||
    !videoDetails.author.trim()
  ) {
    throw new Error("Unable to retrieve YouTube video details.");
  }

  // 5. Process valid transcript segments.
  const segments = result.segments
    .filter(
      (segment) =>
        segment && typeof segment.text === "string" && segment.text.trim(),
    )
    .map((segment) => {
      // Validate original timestamps.
      if (
        !Number.isFinite(segment.offset) ||
        !Number.isFinite(segment.duration) ||
        segment.offset < 0 ||
        segment.duration < 0 ||
        !Number.isFinite(segment.offset + segment.duration)
      ) {
        throw new Error("Invalid transcript segment timestamps.");
      }

      return {
        text: segment.text.trim(),
        startTime: segment.offset,
        endTime: segment.offset + segment.duration,
      };
    })
    .sort((a, b) => a.startTime - b.startTime);

  // 6. Ensure readable transcript content exists.
  if (segments.length === 0) {
    throw new Error("No transcript available for this video.");
  }

  // 7. Return transcript and video details.
  return {
    videoId,
    videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
    title: videoDetails.title,
    channelName: videoDetails.author,
    duration: videoDetails.lengthSeconds,
    segments,
  };
};
