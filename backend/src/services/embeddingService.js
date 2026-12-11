import { env } from '../config/env.js';
import { getGeminiClient } from '../config/gemini.js';
import { ApiError } from '../utils/ApiError.js';

export const generateEmbedding = async (text) => {
  try {
    const ai = getGeminiClient();
    const response = await ai.models.embedContent({
      model: env.geminiEmbeddingModel,
      contents: text,
      config: {
        outputDimensionality: env.embeddingDimension,
      },
    });

    const values = response?.embeddings?.[0]?.values || response?.embedding?.values;
    if (!Array.isArray(values) || values.length === 0) {
      throw new Error('Gemini returned an empty embedding vector.');
    }

    return values;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      503,
      `Gemini embedding service failed: ${error.message || 'Service unavailable'}`
    );
  }
};

export const generateEmbeddingsForChunks = async (chunks) => {
  const embeddings = [];
  for (const chunk of chunks) {
    const vector = await generateEmbedding(chunk);
    embeddings.push(vector);
  }
  return embeddings;
};
