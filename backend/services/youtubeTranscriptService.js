import { fetchTranscript } from "youtube-transcript-plus";

// Extract and validate the YouTube video ID.
export const extractVideoId = (input) => {
  try {
    const url = new URL(input);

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
  } catch (error) {
    throw new Error("Please provide a valid YouTube URL.");
  }
};

// Fetch transcript and preserve original timestamps.
export const getYouTubeTranscript = async (videoUrl) => {
  const videoId = extractVideoId(videoUrl);

  const result = await fetchTranscript(videoId, {
    videoDetails: true,
    retries: 2,
    retryDelay: 1000,
  });

  const segments = result.segments
    .map((segment) => ({
      text: segment.text.trim(),
      startTime: segment.offset,
      endTime: segment.offset + segment.duration,
    }))
    .filter((segment) => segment.text);

  if (!segments.length) {
    throw new Error("No transcript available for this video.");
  }

  return {
    videoId,
    videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
    title: result.videoDetails.title,
    channelName: result.videoDetails.author,
    duration: result.videoDetails.lengthSeconds,
    segments,
  };
};
