import { asyncHandler } from '../utils/asyncHandler.js';
import {
  answerTroubleshootingQuestion,
  retrieveRelevantDocuments,
} from '../services/ragService.js';

export const askAiTroubleshooting = asyncHandler(async (req, res) => {
  const { question, category } = req.body;
  const result = await answerTroubleshootingQuestion({ question, category });

  res.status(200).json({
    success: true,
    ...result,
  });
});

export const retrieveAiDocuments = asyncHandler(async (req, res) => {
  const { query, topK } = req.body;
  const matches = await retrieveRelevantDocuments({ query, topK });

  res.status(200).json({
    success: true,
    matches,
  });
});
