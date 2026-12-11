import express from 'express';
import {
  deleteKnowledgeDocument,
  getKnowledgeDocuments,
  searchKnowledgeDocuments,
  uploadKnowledgeDocument,
} from '../controllers/knowledgeController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { uploadKnowledgeFile } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getKnowledgeDocuments);
router.get('/search', searchKnowledgeDocuments);
router.post(
  '/',
  authorizeRoles('admin'),
  uploadKnowledgeFile.single('file'),
  uploadKnowledgeDocument
);
router.delete('/:id', authorizeRoles('admin'), deleteKnowledgeDocument);

export default router;
