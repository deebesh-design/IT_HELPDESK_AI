import path from 'path';
import { ApiError } from '../utils/ApiError.js';

const normalizeText = (rawText) =>
  rawText
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export const extractTextFromFile = async (file) => {
  if (!file || !file.buffer) {
    throw new ApiError(400, 'No file was uploaded.');
  }

  const ext = path.extname(file.originalname || '').toLowerCase();
  let extractedText = '';

  if (ext === '.txt') {
    extractedText = file.buffer.toString('utf8');
  } else if (ext === '.pdf') {
    try {
      // Import internal parser directly to avoid pdf-parse's debug self-test in ESM
      const pdfParseModule = await import('pdf-parse/lib/pdf-parse.js');
      const pdfParse = pdfParseModule.default || pdfParseModule;
      const parsed = await pdfParse(file.buffer);
      extractedText = parsed?.text || '';
    } catch (error) {
      throw new ApiError(400, `Unable to extract text from PDF file: ${error.message}`);
    }
  } else {
    throw new ApiError(400, 'Unsupported file format. Please upload a .pdf or .txt file.');
  }

  const cleaned = normalizeText(extractedText);
  if (!cleaned) {
    throw new ApiError(400, 'The uploaded document does not contain any readable text.');
  }

  return {
    text: cleaned,
    fileType: ext.slice(1),
  };
};
