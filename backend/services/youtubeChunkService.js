const MAX_CHUNK_SIZE = 1000;

export const createYouTubeChunks = (segments) => {
  // 1. Validate transcript segments.
  if (!Array.isArray(segments) || segments.length === 0) {
    throw new Error("Transcript segments are required.");
  }

  const chunks = [];

  let currentSegments = [];
  let currentTextLength = 0;

  // 2. Save the current chunk.
  const saveChunk = () => {
    if (currentSegments.length === 0) return;

    const first = currentSegments[0];

    chunks.push({
      chunkIndex: chunks.length,

      text: currentSegments.map((segment) => segment.text).join(" "),

      startTime: first.startTime,

      endTime: Math.max(...currentSegments.map((segment) => segment.endTime)),
    });

    currentSegments = [];
    currentTextLength = 0;
  };

  // 3. Process transcript segments.
  for (const segment of segments) {
    // Skip invalid or empty text.
    if (!segment || typeof segment.text !== "string") {
      continue;
    }

    const text = segment.text.trim();

    if (!text) continue;

    // 4. Validate original timestamps.
    if (
      !Number.isFinite(segment.startTime) ||
      !Number.isFinite(segment.endTime) ||
      segment.startTime < 0 ||
      segment.endTime < segment.startTime
    ) {
      throw new Error("Invalid transcript segment timestamps.");
    }

    // 5. Calculate the required separator space.
    const separatorLength = currentSegments.length > 0 ? 1 : 0;

    // 6. Save the current chunk if the next segment
    // would exceed the maximum chunk size.
    if (
      currentSegments.length > 0 &&
      currentTextLength + separatorLength + text.length > MAX_CHUNK_SIZE
    ) {
      saveChunk();
    }

    // 7. Calculate the actual chunk text length.
    currentTextLength += text.length + (currentSegments.length > 0 ? 1 : 0);

    // 8. Preserve the original transcript timestamps.
    currentSegments.push({
      text,
      startTime: segment.startTime,
      endTime: segment.endTime,
    });
  }

  // 9. Save the remaining chunk.
  saveChunk();

  // 10. Ensure readable transcript content exists.
  if (chunks.length === 0) {
    throw new Error("No readable transcript text found.");
  }

  return chunks;
};
