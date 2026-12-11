export const chunkText = (text, options = {}) => {
  const chunkSize = options.chunkSize || 800;
  const overlap = options.overlap || 150;

  if (!text || typeof text !== 'string') {
    return [];
  }

  const cleaned = text.trim();
  if (!cleaned) {
    return [];
  }

  if (cleaned.length <= chunkSize) {
    return [cleaned];
  }

  const chunks = [];
  let startIndex = 0;

  while (startIndex < cleaned.length) {
    let endIndex = Math.min(startIndex + chunkSize, cleaned.length);

    // Prefer splitting at a natural boundary (paragraph or sentence) near the end
    if (endIndex < cleaned.length) {
      const searchStart = Math.max(startIndex + Math.floor(chunkSize * 0.5), startIndex);
      const slice = cleaned.slice(searchStart, endIndex);
      const lastParagraphBreak = slice.lastIndexOf('\n\n');
      const lastSentenceBreak = Math.max(
        slice.lastIndexOf('. '),
        slice.lastIndexOf('.\n'),
        slice.lastIndexOf('\n')
      );

      if (lastParagraphBreak !== -1) {
        endIndex = searchStart + lastParagraphBreak + 2;
      } else if (lastSentenceBreak !== -1) {
        endIndex = searchStart + lastSentenceBreak + 1;
      }
    }

    const chunk = cleaned.slice(startIndex, endIndex).trim();
    if (chunk) {
      chunks.push(chunk);
    }

    if (endIndex >= cleaned.length) {
      break;
    }

    const nextStart = endIndex - overlap;
    startIndex = nextStart > startIndex ? nextStart : endIndex;
  }

  return chunks;
};
