
const MAX_CHUNK_SIZE = 1000;

export const createYouTubeChunks = (segments) => {
  if (!Array.isArray(segments) || segments.length === 0) {
    throw new Error("Transcript segments are required.");
  }

  const chunks = [];
  let currentSegments = [];
  let currentTextLength = 0;

  const saveChunk = () => {
    if (!currentSegments.length) return;

    const first = currentSegments[0];
    const last = currentSegments[currentSegments.length - 1];

    chunks.push({
      chunkIndex: chunks.length,
      text: currentSegments
        .map((segment) => segment.text.trim())
        .join(" "),
      startTime: first.startTime,
      endTime: last.endTime,
    });

    currentSegments = [];
    currentTextLength = 0;
  };

  for (const segment of segments) {
    const text = segment.text?.trim();

    if (!text) continue;

    if (
      currentSegments.length > 0 &&
      currentTextLength + text.length > MAX_CHUNK_SIZE
    ) {
      saveChunk();
    }

    currentSegments.push(segment);
    currentTextLength += text.length + 1;
  }

  saveChunk();

  return chunks;
};
