import express from 'express';
import {
  createUser,
  deleteUser,
  getAllUsers,
  getTechnicians,
  updateUser,
} from '../controllers/userController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createUserSchema, updateUserSchema } from '../validators/userValidator.js';

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/', getAllUsers);
router.get('/technicians', getTechnicians);
router.post('/', validateBody(createUserSchema), createUser);
router.patch('/:id', validateBody(updateUserSchema), updateUser);
router.delete('/:id', deleteUser);

export default router;
