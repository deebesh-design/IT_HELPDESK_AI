
import mongoose from 'mongoose';
import { KnowledgeBase } from '../models/KnowledgeBase.js';
import { TICKET_CATEGORIES } from '../models/Ticket.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { extractTextFromFile } from '../services/textExtractor.js';
import { chunkText } from '../services/chunkingService.js';
import {
  deleteDocumentVectors,
  upsertDocumentChunks,
} from '../services/vectorService.js';
import { retrieveRelevantDocuments } from '../services/ragService.js';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const uploadKnowledgeDocument = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Please attach a PDF or TXT troubleshooting document.');
  }

  const rawTitle = req.body.title?.trim() || req.file.originalname.replace(/\.[^.]+$/, '');
  if (rawTitle.length < 3 || rawTitle.length > 150) {
    throw new ApiError(400, 'Document title must be between 3 and 150 characters.');
  }

  const category = TICKET_CATEGORIES.includes(req.body.category)
    ? req.body.category
    : 'Other';

  const { text, fileType } = await extractTextFromFile(req.file);
  const chunks = chunkText(text, { chunkSize: 800, overlap: 150 });

  if (chunks.length === 0) {
    throw new ApiError(400, 'No usable text chunks could be created from this document.');
  }

  const documentId = new mongoose.Types.ObjectId();

  const vectorIds = await upsertDocumentChunks({
    documentId,
    title: rawTitle,
    fileName: req.file.originalname,
    category,
    chunks,
  });

  const document = await KnowledgeBase.create({
    _id: documentId,
    title: rawTitle,
    fileName: req.file.originalname,
    fileType,
    fileSize: req.file.size,
    category,
    chunkCount: chunks.length,
    vectorIds,
    textPreview: text.slice(0, 450),
    uploadedBy: req.user._id,
  });

  const populated = await KnowledgeBase.findById(document._id).populate(
    'uploadedBy',
    'name email'
  );

  res.status(201).json({
    success: true,
    message: 'Knowledge document ingested and indexed into Pinecone successfully.',
    document: populated,
  });
});

export const getKnowledgeDocuments = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.category) {
    filter.category = req.query.category;
  }

  const [documents, total] = await Promise.all([
    KnowledgeBase.find(filter)
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    KnowledgeBase.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    documents,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const searchKnowledgeDocuments = asyncHandler(async (req, res) => {
  const query = (req.query.q || '').trim();
  const category = req.query.category || undefined;

  if (!query) {
    const documents = await KnowledgeBase.find(category ? { category } : {})
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(20);

    return res.status(200).json({
      success: true,
      mode: 'list',
      documents,
      matches: [],
    });
  }

  try {
    const matches = await retrieveRelevantDocuments({
      query,
      topK: 6,
      category,
    });

    const docIds = [...new Set(matches.map((m) => m.documentId).filter(Boolean))];
    const documents = docIds.length
      ? await KnowledgeBase.find({ _id: { $in: docIds } }).populate('uploadedBy', 'name email')
      : [];

    return res.status(200).json({
      success: true,
      mode: 'semantic',
      documents,
      matches,
    });
  } catch (_vectorError) {
    const safeRegex = new RegExp(escapeRegex(query), 'i');
    const mongoFilter = {
      ...(category ? { category } : {}),
      $or: [{ title: safeRegex }, { fileName: safeRegex }, { textPreview: safeRegex }],
    };

    const documents = await KnowledgeBase.find(mongoFilter)
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(20);

    return res.status(200).json({
      success: true,
      mode: 'keyword-fallback',
      documents,
      matches: [],
    });
  }
});

export const deleteKnowledgeDocument = asyncHandler(async (req, res) => {
  const doc = await KnowledgeBase.findById(req.params.id);
  if (!doc) {
    throw new ApiError(404, 'Knowledge document not found.');
  }

  if (doc.vectorIds?.length) {
    await deleteDocumentVectors(doc.vectorIds);
  }

  await KnowledgeBase.deleteOne({ _id: doc._id });

  res.status(200).json({
    success: true,
    message: 'Knowledge document and its vector embeddings deleted successfully.',
  });
});
