import express from 'express';
import {
  addTicketComment,
  assignTicket,
  createTicket,
  deleteTicket,
  getTicketById,
  getTickets,
  updateTicket,
  updateTicketStatus,
} from '../controllers/ticketController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  addCommentSchema,
  assignTicketSchema,
  createTicketSchema,
  updateStatusSchema,
  updateTicketSchema,
} from '../validators/ticketValidator.js';

const router = express.Router();

router.use(authenticate);

router.post('/', validateBody(createTicketSchema), createTicket);
router.get('/', getTickets);
router.get('/:id', getTicketById);
router.patch('/:id', validateBody(updateTicketSchema), updateTicket);
router.delete('/:id', deleteTicket);

router.patch(
  '/:id/assign',
  authorizeRoles('admin'),
  validateBody(assignTicketSchema),
  assignTicket
);

router.patch(
  '/:id/status',
  authorizeRoles('technician', 'admin'),
  validateBody(updateStatusSchema),
  updateTicketStatus
);

router.post('/:id/comments', validateBody(addCommentSchema), addTicketComment);

export default router;
