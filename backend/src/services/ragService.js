
import { env } from '../config/env.js';
import { getGeminiClient } from '../config/gemini.js';
import { ApiError } from '../utils/ApiError.js';
import { querySimilarChunks } from './vectorService.js';

const MIN_RELEVANCE_SCORE = 0.35;

const extractNumberedSteps = (answerText) => {
  const lines = answerText.split('\n').map((line) => line.trim());
  return lines
    .filter((line) => /^\d+[.)]\s+/.test(line))
    .map((line) => line.replace(/^\d+[.)]\s+/, '').trim())
    .filter(Boolean);
};

const deduplicateSources = (matches) => {
  const sourceMap = new Map();

  for (const match of matches) {
    const key = match.documentId || match.title || match.fileName;
    if (!sourceMap.has(key)) {
      sourceMap.set(key, {
        documentId: match.documentId,
        title: match.title,
        fileName: match.fileName,
        category: match.category,
        relevanceScore: match.score,
      });
    }
  }

  return Array.from(sourceMap.values());
};

export const retrieveRelevantDocuments = async ({ query, topK = 4, category }) => {
  const matches = await querySimilarChunks({
    query,
    topK,
    category,
  });

  return matches.filter(
    (match) => match.score >= MIN_RELEVANCE_SCORE && match.text && match.text.trim().length > 0
  );
};

export const answerTroubleshootingQuestion = async ({ question, category }) => {
  const relevantChunks = await retrieveRelevantDocuments({
    query: question,
    topK: 4,
    category,
  });

  if (relevantChunks.length === 0) {
    return {
      answer:
        'The IT Helpdesk knowledge base does not contain suitable troubleshooting information for this question. Please submit a support ticket so a technician can assist you.',
      steps: [],
      sources: [],
      hasKnowledgeMatch: false,
    };
  }

  const contextBlocks = relevantChunks
    .map(
      (chunk, index) =>
        `[Document ${index + 1}] Title: ${chunk.title} (${chunk.fileName})\n${chunk.text}`
    )
    .join('\n\n---\n\n');

  const prompt = `You are a helpful IT Helpdesk Support Assistant.
Answer the user's technical question using ONLY the knowledge base excerpts provided below.
Do NOT invent steps, tools, commands, or document sources that are not supported by the context.
If the provided excerpts do not fully resolve the issue, state clearly what is covered and recommend opening an IT support ticket for remaining steps.

Provide:
1. A brief summary of the likely cause or solution.
2. Clear, numbered troubleshooting steps (1., 2., 3., ...).

KNOWLEDGE BASE CONTEXT:
${contextBlocks}

USER QUESTION:
${question}`;

  try {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: env.geminiChatModel,
      contents: prompt,
    });

    const answerText = response?.text?.trim();
    if (!answerText) {
      throw new Error('Gemini returned an empty response.');
    }

    return {
      answer: answerText,
      steps: extractNumberedSteps(answerText),
      sources: deduplicateSources(relevantChunks),
      hasKnowledgeMatch: true,
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      503,
      `Gemini AI troubleshooting service failed: ${error.message || 'Service unavailable'}`
    );
  }
};
