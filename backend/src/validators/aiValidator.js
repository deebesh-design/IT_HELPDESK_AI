import { z } from 'zod';
import { TICKET_CATEGORIES } from '../models/Ticket.js';

export const askAiSchema = z.object({
  question: z
    .string({ required_error: 'Question is required' })
    .trim()
    .min(5, 'Question must be at least 5 characters')
    .max(1000, 'Question cannot exceed 1000 characters'),
  category: z.enum(TICKET_CATEGORIES).optional(),
});

export const retrieveDocsSchema = z.object({
  query: z
    .string({ required_error: 'Search query is required' })
    .trim()
    .min(2, 'Query must be at least 2 characters')
    .max(500, 'Query cannot exceed 500 characters'),
  topK: z.number().int().min(1).max(10).optional().default(4),
});
