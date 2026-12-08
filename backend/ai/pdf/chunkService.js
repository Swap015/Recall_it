export const chunkPdfPages = (pages, chunkSize = 1000, overlap = 150) => {
  // Validate pages
  if (!Array.isArray(pages)) {
    throw new Error("PDF pages must be an array.");
  }

  // Validate chunk settings
  if (
    !Number.isInteger(chunkSize) ||
    !Number.isInteger(overlap) ||
    chunkSize <= 0 ||
    overlap < 0 ||
    overlap >= chunkSize
  ) {
    throw new Error("Invalid chunk size or overlap.");
  }

  const allChunks = [];

  let chunkIndex = 0;

  // Process each PDF page separately
  for (const page of pages) {
    if (
      !page ||
      typeof page.text !== "string" ||
      !Number.isInteger(page.pageNumber) ||
      page.pageNumber < 1
    ) {
      throw new Error("Invalid PDF page data.");
    }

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

        if (
          lastSpace > start + chunkSize * 0.6 &&
          lastSpace - start > overlap
        ) {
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

      // Stop when the end of the page is reached
      if (end >= text.length) {
        break;
      }

      // Preserve overlap and guarantee forward movement
      start = Math.max(start + 1, end - overlap);
    }
  }

  return allChunks;
};
