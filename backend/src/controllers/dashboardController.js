import { Ticket } from '../models/Ticket.js';
import { User } from '../models/User.js';
import { KnowledgeBase } from '../models/KnowledgeBase.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  buildDashboardCacheKey,
  getCachedDashboardStats,
  setCachedDashboardStats,
} from '../services/cacheService.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  const cacheKey = buildDashboardCacheKey(req.user);
  const cachedStats = await getCachedDashboardStats(cacheKey);

  if (cachedStats) {
    return res.status(200).json({
      success: true,
      cached: true,
      stats: cachedStats,
    });
  }

  const scopeFilter = {};
  if (req.user.role === 'user') {
    scopeFilter.createdBy = req.user._id;
  } else if (req.user.role === 'technician') {
    scopeFilter.assignedTo = req.user._id;
  }

  const [
    total,
    open,
    inProgress,
    resolved,
    closed,
    lowPriority,
    mediumPriority,
    highPriority,
    categoryAgg,
    recentTickets,
  ] = await Promise.all([
    Ticket.countDocuments(scopeFilter),
    Ticket.countDocuments({ ...scopeFilter, status: 'Open' }),
    Ticket.countDocuments({ ...scopeFilter, status: 'In Progress' }),
    Ticket.countDocuments({ ...scopeFilter, status: 'Resolved' }),
    Ticket.countDocuments({ ...scopeFilter, status: 'Closed' }),
    Ticket.countDocuments({ ...scopeFilter, priority: 'Low' }),
    Ticket.countDocuments({ ...scopeFilter, priority: 'Medium' }),
    Ticket.countDocuments({ ...scopeFilter, priority: 'High' }),
    Ticket.aggregate([
      { $match: scopeFilter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    Ticket.find(scopeFilter)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 })
      .limit(5),
  ]);

  const byCategory = {};
  for (const item of categoryAgg) {
    byCategory[item._id] = item.count;
  }

  const stats = {
    total,
    open,
    inProgress,
    resolved,
    closed,
    byPriority: {
      Low: lowPriority,
      Medium: mediumPriority,
      High: highPriority,
    },
    byCategory,
    recentTickets,
  };

  if (req.user.role === 'admin') {
    const [totalUsers, totalTechnicians, totalKnowledgeDocs] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ role: 'technician', isActive: true }),
      KnowledgeBase.countDocuments({}),
    ]);

    stats.adminSummary = {
      totalUsers,
      totalTechnicians,
      totalKnowledgeDocs,
    };
  }

  await setCachedDashboardStats(cacheKey, stats);

  return res.status(200).json({
    success: true,
    cached: false,
    stats,
  });
});
