import mongoose from 'mongoose';
import { Ticket } from '../models/Ticket.js';
import { Comment } from '../models/Comment.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateTicketCode } from '../utils/generateTicketCode.js';
import { invalidateDashboardStatsCache } from '../services/cacheService.js';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getRefId = (field) => {
  if (!field) return null;
  return field._id ? field._id.toString() : field.toString();
};

const canAccessTicket = (user, ticket) => {
  if (user.role === 'admin') return true;
  if (user.role === 'technician') {
    return getRefId(ticket.assignedTo) === user._id.toString();
  }
  return getRefId(ticket.createdBy) === user._id.toString();
};

const findTicketByIdentifier = async (id) => {
  const query = mongoose.Types.ObjectId.isValid(id)
    ? { _id: id }
    : { ticketId: id };

  return Ticket.findOne(query)
    .populate('createdBy', 'name email role department')
    .populate('assignedTo', 'name email role department');
};

export const createTicket = asyncHandler(async (req, res) => {
  const { title, description, category, priority } = req.body;

  const ticket = await Ticket.create({
    ticketId: generateTicketCode(),
    title,
    description,
    category,
    priority: priority || 'Medium',
    status: 'Open',
    createdBy: req.user._id,
  });

  await invalidateDashboardStatsCache();

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', 'name email role department')
    .populate('assignedTo', 'name email role department');

  res.status(201).json({
    success: true,
    message: 'Support ticket created successfully.',
    ticket: populated,
  });
});

export const getTickets = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const skip = (page - 1) * limit;

  const filter = {};

  if (req.user.role === 'user') {
    filter.createdBy = req.user._id;
  } else if (req.user.role === 'technician') {
    filter.assignedTo = req.user._id;
  }

  if (req.query.status) {
    filter.status = req.query.status;
  }
  if (req.query.priority) {
    filter.priority = req.query.priority;
  }
  if (req.query.category) {
    filter.category = req.query.category;
  }

  if (req.query.search && req.query.search.trim()) {
    const safeRegex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    filter.$or = [
      { ticketId: safeRegex },
      { title: safeRegex },
      { description: safeRegex },
    ];
  }

  const [tickets, total] = await Promise.all([
    Ticket.find(filter)
      .populate('createdBy', 'name email role department')
      .populate('assignedTo', 'name email role department')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Ticket.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    tickets,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getTicketById = asyncHandler(async (req, res) => {
  const ticket = await findTicketByIdentifier(req.params.id);
  if (!ticket) {
    throw new ApiError(404, 'Ticket not found.');
  }

  if (!canAccessTicket(req.user, ticket)) {
    throw new ApiError(403, 'You do not have permission to view this ticket.');
  }

  const comments = await Comment.find({ ticket: ticket._id })
    .populate('author', 'name email role')
    .sort({ createdAt: 1 });

  res.status(200).json({
    success: true,
    ticket,
    comments,
  });
});

export const updateTicket = asyncHandler(async (req, res) => {
  const ticket = await findTicketByIdentifier(req.params.id);
  if (!ticket) {
    throw new ApiError(404, 'Ticket not found.');
  }

  const isOwner = getRefId(ticket.createdBy) === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isAdmin && !isOwner) {
    throw new ApiError(403, 'You do not have permission to update this ticket.');
  }

  if (!isAdmin && ticket.status !== 'Open') {
    throw new ApiError(403, 'Only Open tickets can be edited by the requester.');
  }

  if (!isAdmin && req.body.priority !== undefined) {
    throw new ApiError(403, 'Only administrators can change ticket priority.');
  }

  const { title, description, category, priority } = req.body;
  if (title !== undefined) ticket.title = title;
  if (description !== undefined) ticket.description = description;
  if (category !== undefined) ticket.category = category;
  if (priority !== undefined && isAdmin) ticket.priority = priority;

  await ticket.save();
  await invalidateDashboardStatsCache();

  const updated = await findTicketByIdentifier(ticket._id);

  res.status(200).json({
    success: true,
    message: 'Ticket updated successfully.',
    ticket: updated,
  });
});

export const deleteTicket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    throw new ApiError(404, 'Ticket not found.');
  }

  const isOwner = getRefId(ticket.createdBy) === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isAdmin && !(isOwner && ticket.status === 'Open')) {
    throw new ApiError(403, 'You do not have permission to delete this ticket.');
  }

  await Promise.all([
    Comment.deleteMany({ ticket: ticket._id }),
    Ticket.deleteOne({ _id: ticket._id }),
  ]);

  await invalidateDashboardStatsCache();

  res.status(200).json({
    success: true,
    message: 'Ticket deleted successfully.',
  });
});

export const assignTicket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    throw new ApiError(404, 'Ticket not found.');
  }

  const { technicianId } = req.body;

  if (technicianId === null) {
    ticket.assignedTo = null;
  } else {
    const technician = await User.findById(technicianId);
    if (!technician || !technician.isActive) {
      throw new ApiError(404, 'Selected technician account was not found or is inactive.');
    }
    if (!['technician', 'admin'].includes(technician.role)) {
      throw new ApiError(400, 'Tickets can only be assigned to a technician or admin.');
    }
    ticket.assignedTo = technician._id;
  }

  await ticket.save();
  await invalidateDashboardStatsCache();

  const updated = await findTicketByIdentifier(ticket._id);

  res.status(200).json({
    success: true,
    message: technicianId ? 'Ticket assigned to technician.' : 'Ticket unassigned.',
    ticket: updated,
  });
});

export const updateTicketStatus = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    throw new ApiError(404, 'Ticket not found.');
  }

  if (!canAccessTicket(req.user, ticket)) {
    throw new ApiError(403, 'You do not have permission to update this ticket status.');
  }

  const { status, resolutionComment } = req.body;
  ticket.status = status;
  await ticket.save();

  if (resolutionComment && resolutionComment.trim()) {
    await Comment.create({
      ticket: ticket._id,
      author: req.user._id,
      message: resolutionComment.trim(),
      isResolution: status === 'Resolved' || status === 'Closed',
    });
  }

  await invalidateDashboardStatsCache();

  const updated = await findTicketByIdentifier(ticket._id);
  const comments = await Comment.find({ ticket: ticket._id })
    .populate('author', 'name email role')
    .sort({ createdAt: 1 });

  res.status(200).json({
    success: true,
    message: `Ticket status updated to ${status}.`,
    ticket: updated,
    comments,
  });
});

export const addTicketComment = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    throw new ApiError(404, 'Ticket not found.');
  }

  if (!canAccessTicket(req.user, ticket)) {
    throw new ApiError(403, 'You do not have permission to comment on this ticket.');
  }

  const canMarkResolution = ['technician', 'admin'].includes(req.user.role);

  const comment = await Comment.create({
    ticket: ticket._id,
    author: req.user._id,
    message: req.body.message,
    isResolution: canMarkResolution ? Boolean(req.body.isResolution) : false,
  });

  const populatedComment = await Comment.findById(comment._id).populate(
    'author',
    'name email role'
  );

  res.status(201).json({
    success: true,
    message: 'Comment added successfully.',
    comment: populatedComment,
  });
});
