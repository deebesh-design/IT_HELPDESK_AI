import { z } from 'zod';
import { USER_ROLES } from '../models/User.js';

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(100),
  role: z.enum(USER_ROLES).default('user'),
  department: z.string().trim().max(80).optional().default('General'),
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    role: z.enum(USER_ROLES).optional(),
    department: z.string().trim().max(80).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
