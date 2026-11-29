

export const chunkPdfPages = (pages, chunkSize = 1000, overlap = 150) => {
  // Validate chunk settings
  if (chunkSize <= 0 || overlap < 0 || overlap >= chunkSize) {
    throw new Error("Invalid chunk size or overlap.");
  }

  const allChunks = [];

  let chunkIndex = 0;

  // Process each PDF page separately
  for (const page of pages) {
    const text = page.text.trim();

    // Skip empty pages
    if (!text) {
      continue;
    }

    let start = 0;

    while (start < text.length) {
      let end = Math.min(start + chunkSize, text.length);

      // Try to avoid cutting words in half
      if (end < text.length) {
        const lastSpace = text.lastIndexOf(" ", end);

        if (lastSpace > start + chunkSize * 0.6) {
          end = lastSpace;
        }
      }

      const chunkText = text.slice(start, end).trim();

      if (chunkText) {
        allChunks.push({
          chunkIndex,
          pageNumber: page.pageNumber,
          text: chunkText,
        });

        chunkIndex++;
      }

      // Move forward while keeping some overlapping text
      if (end >= text.length) {
        break;
      }

      start = end - overlap;
    }
  }

  return allChunks;
};
