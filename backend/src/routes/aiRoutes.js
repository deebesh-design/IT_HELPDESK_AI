import express from 'express';
import {
  askAiTroubleshooting,
  retrieveAiDocuments,
} from '../controllers/aiController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { aiRateLimiter } from '../middleware/aiRateLimiter.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { askAiSchema, retrieveDocsSchema } from '../validators/aiValidator.js';

const router = express.Router();

router.use(authenticate);

router.post('/ask', aiRateLimiter, validateBody(askAiSchema), askAiTroubleshooting);
router.post('/retrieve', validateBody(retrieveDocsSchema), retrieveAiDocuments);

export default router;
