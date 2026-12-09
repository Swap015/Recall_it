import "dotenv/config";

const SUPADATA_BASE_URL = "https://api.supadata.ai/v1";
const TRANSCRIPT_TIMEOUT = 30000;

// Extract and validate YouTube video ID.
export const extractVideoId = (input) => {
  try {
    if (typeof input !== "string" || !input.trim()) {
      throw new Error("YouTube URL is required.");
    }

    const url = new URL(input.trim());

    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("Invalid YouTube URL protocol.");
    }

    let videoId = null;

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

    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      throw new Error("Invalid YouTube URL.");
    }

    return videoId;
  } catch {
    throw new Error("Please provide a valid YouTube URL.");
  }
};

// Reusable Supadata API request.
const requestSupadata = async (endpoint, params = {}) => {
  if (!process.env.SUPADATA_API_KEY) {
    throw new Error("SUPADATA_API_KEY is not configured.");
  }

  const url = new URL(`${SUPADATA_BASE_URL}/${endpoint}`);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    method: "GET",

    headers: {
      "x-api-key": process.env.SUPADATA_API_KEY,
      Accept: "application/json",
    },

    signal: AbortSignal.timeout(TRANSCRIPT_TIMEOUT),
  });

  if (response.status === 206) {
    throw new Error("No transcript available for this video.");
  }

  if (response.status === 404) {
    throw new Error("YouTube video is unavailable.");
  }

  if (response.status === 402) {
    throw new Error("YouTube transcript credits exhausted.");
  }

  if (response.status === 429) {
    throw new Error(
      "YouTube transcript request limit reached. Try again later.",
    );
  }

  if (response.status === 401) {
    throw new Error("Invalid Supadata API credentials.");
  }

  if (response.status === 403) {
    throw new Error("Unable to access this YouTube video.");
  }

  if (!response.ok) {
    throw new Error(`Supadata API failed with status ${response.status}.`);
  }

  const data = await response.json();

  console.log("Supadata request completed:", {
    endpoint,
    status: response.status,
    credits: response.headers.get("x-billable-requests"),
  });

  return data;
};

// Fetch native transcript and video metadata.
export const getYouTubeTranscript = async (videoUrl) => {
  // 1. Extract video ID.
  const videoId = extractVideoId(videoUrl);

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;

  // 2. Fetch existing transcript only.
  const transcript = await requestSupadata("transcript", {
    url: canonicalUrl,
    text: false,
    mode: "native",
  });

  // Native transcripts normally return directly.
  if (transcript.jobId) {
    throw new Error(
      "Transcript is not immediately available. Try another video.",
    );
  }

  // 3. Validate transcript.
  if (!Array.isArray(transcript.content) || transcript.content.length === 0) {
    throw new Error("No transcript available for this video.");
  }

  // 4. Convert milliseconds into seconds.
  const segments = transcript.content
    .filter(
      (segment) =>
        segment && typeof segment.text === "string" && segment.text.trim(),
    )
    .map((segment) => {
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

        startTime: segment.offset / 1000,

        endTime: (segment.offset + segment.duration) / 1000,
      };
    })
    .sort((a, b) => a.startTime - b.startTime);

  if (segments.length === 0) {
    throw new Error("No transcript available for this video.");
  }

  // 5. Fetch metadata only after successful transcript retrieval.
  const metadata = await requestSupadata("metadata", {
    url: canonicalUrl,
  });

  // 6. Validate video metadata.
  if (
    typeof metadata.title !== "string" ||
    !metadata.title.trim() ||
    typeof metadata.author?.displayName !== "string" ||
    !metadata.author.displayName.trim()
  ) {
    throw new Error("Unable to retrieve YouTube video details.");
  }

  // 7. Preserve existing response structure.
  return {
    videoId,

    videoUrl: canonicalUrl,

    title: metadata.title.trim(),

    channelName: metadata.author.displayName.trim(),

    duration: metadata.media?.duration,

    segments,
  };
};
