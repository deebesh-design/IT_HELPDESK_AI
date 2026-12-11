import { GoogleGenAI } from '@google/genai';
import { env } from './env.js';
import { ApiError } from '../utils/ApiError.js';

let geminiInstance = null;

export const getGeminiClient = () => {
  if (!env.geminiApiKey) {
    throw new ApiError(
      503,
      'Gemini AI service is not configured. Please set GEMINI_API_KEY in backend environment variables.'
    );
  }

  if (!geminiInstance) {
    geminiInstance = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }

  return geminiInstance;
};
