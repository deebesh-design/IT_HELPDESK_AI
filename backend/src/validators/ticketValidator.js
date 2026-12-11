import { z } from 'zod';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../models/Ticket.js';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const createTicketSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(150, 'Title cannot exceed 150 characters'),
  description: z
    .string({ required_error: 'Description is required' })
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(3000, 'Description cannot exceed 3000 characters'),
  category: z.enum(TICKET_CATEGORIES, {
    errorMap: () => ({ message: 'Invalid ticket category' }),
  }),
  priority: z
    .enum(TICKET_PRIORITIES, {
      errorMap: () => ({ message: 'Invalid ticket priority' }),
    })
    .optional()
    .default('Medium'),
});

export const updateTicketSchema = z
  .object({
    title: z.string().trim().min(3).max(150).optional(),
    description: z.string().trim().min(10).max(3000).optional(),
    category: z.enum(TICKET_CATEGORIES).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const assignTicketSchema = z.object({
  technicianId: z
    .string({ required_error: 'technicianId is required' })
    .regex(objectIdRegex, 'Invalid technician ID format')
    .nullable(),
});

export const updateStatusSchema = z.object({
  status: z.enum(TICKET_STATUSES, {
    errorMap: () => ({ message: 'Invalid ticket status' }),
  }),
  resolutionComment: z.string().trim().max(2000).optional(),
});

export const addCommentSchema = z.object({
  message: z
    .string({ required_error: 'Comment message is required' })
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(2000, 'Comment cannot exceed 2000 characters'),
  isResolution: z.boolean().optional().default(false),
});
