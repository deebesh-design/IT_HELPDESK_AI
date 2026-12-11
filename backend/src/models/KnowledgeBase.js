import mongoose from 'mongoose';
import { TICKET_CATEGORIES } from './Ticket.js';

const knowledgeBaseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    fileType: {
      type: String,
      enum: ['pdf', 'txt'],
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    category: {
      type: String,
      enum: TICKET_CATEGORIES,
      default: 'Other',
      index: true,
    },
    chunkCount: {
      type: Number,
      required: true,
      min: 1,
    },
    vectorIds: {
      type: [String],
      default: [],
    },
    textPreview: {
      type: String,
      default: '',
      maxlength: 500,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

knowledgeBaseSchema.index({ title: 'text', fileName: 'text', textPreview: 'text' });

knowledgeBaseSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export const KnowledgeBase = mongoose.model('KnowledgeBase', knowledgeBaseSchema);
