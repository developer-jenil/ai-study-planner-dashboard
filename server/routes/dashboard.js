const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const StudyData = require('../models/StudyData');
const { getClient, isRedisReady } = require('../config/redis');

// @route   GET /api/dashboard
// @desc    Get the authenticated user's study planner data
// @access  Private (Protected by JWT)
router.get('/', auth, async (req, res) => {
  try {
    const limit = req.query.limit !== undefined ? parseInt(req.query.limit, 10) : null;
    let offset = req.query.offset !== undefined ? parseInt(req.query.offset, 10) : 0;
    if (isNaN(offset) || offset < 0) offset = 0;

    const limitStr = (limit !== null && !isNaN(limit) && limit >= 0) ? limit : 'none';
    const cacheKey = `user:dashboard:${req.user.id}:${limitStr}:${offset}`;

    // Try to retrieve cached dashboard data from Redis
    if (isRedisReady()) {
      try {
        const cachedData = await getClient().get(cacheKey);
        if (cachedData) {
          return res.json(JSON.parse(cachedData));
        }
      } catch (redisErr) {
        console.error('Redis GET dashboard failed:', redisErr.message);
      }
    }

    const projection = {
      userId: 1,
      pomodoroSettings: 1,
      _id: 1
    };
    let totalTasks = undefined;

    if (limit !== null && !isNaN(limit) && limit >= 0) {
      const countDoc = await StudyData.findOne({ userId: req.user.id }, { tasks: 1 });
      totalTasks = countDoc && countDoc.tasks ? countDoc.tasks.length : 0;

      // MongoDB rejects $slice with count 0, so only include sliced tasks when limit > 0
      if (limit > 0) {
        projection.tasks = { $slice: [offset, limit] };
      }
    } else {
      projection.tasks = 1;
    }

    const dashboardData = await StudyData.findOne({ userId: req.user.id }, projection).populate('userId', 'email');

    // If no document exists, return a default clean structure
    if (!dashboardData) {
      const defaultData = {
        userId: req.user.id,
        tasks: [],
        pomodoroSettings: {
          workDuration: 1500,
          breakDuration: 300
        }
      };

      // Cache the default data structure
      if (isRedisReady()) {
        try {
          await getClient().set(cacheKey, JSON.stringify(defaultData), { EX: 3600 });
        } catch (redisErr) {
          console.error('Redis SET default dashboard failed:', redisErr.message);
        }
      }

      return res.json(defaultData);
    }

    let responseData = dashboardData;
    if (totalTasks !== undefined) {
      responseData = dashboardData.toJSON();
      if (limit === 0) {
        responseData.tasks = [];
      }
      responseData.pagination = {
        totalTasks,
        limit,
        offset
      };
    }

    // Cache the retrieved dashboard data in Redis (expires in 1 hour)
    if (isRedisReady()) {
      try {
        await getClient().set(cacheKey, JSON.stringify(responseData), { EX: 3600 });
      } catch (redisErr) {
        console.error('Redis SET dashboard failed:', redisErr.message);
      }
    }

    return res.json(responseData);
  } catch (err) {
    console.error(`GET /api/dashboard error: ${err.message}`);
    return res.status(500).json({ msg: 'Server error fetching study planner data' });
  }
});

const DATE_STR_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateStr(value) {
  if (typeof value !== 'string' || !DATE_STR_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function normalizeIncomingTasks(rawTasks) {
  const normalized = [];

  for (const task of rawTasks) {
    if (!task || typeof task !== 'object') {
      return { error: 'Each task must be an object' };
    }

    const next = { ...task };
    const isDaily = Boolean(next.isDaily);
    next.isDaily = isDaily;

    if (next.note !== undefined && next.note !== null) {
      if (typeof next.note !== 'string') {
        return { error: `Note for "${next.title || 'Untitled'}" must be a string` };
      }
      next.note = next.note.trim();
    }

    if (next.dailyNotes !== undefined && next.dailyNotes !== null) {
      if (typeof next.dailyNotes !== 'object' || Array.isArray(next.dailyNotes)) {
        return { error: `Daily notes for "${next.title || 'Untitled'}" must be an object mapping YYYY-MM-DD to text` };
      }
      const cleanNotes = {};
      for (const [dateKey, val] of Object.entries(next.dailyNotes)) {
        if (!isValidDateStr(dateKey) || typeof val !== 'string') continue;
        const trimmed = val.trim();
        if (trimmed) cleanNotes[dateKey] = trimmed;
      }
      next.dailyNotes = cleanNotes;
    }

    if (Array.isArray(next.completedDates)) {
      next.completedDates = Array.from(new Set(next.completedDates.filter(isValidDateStr))).sort();
    } else {
      next.completedDates = [];
    }

    if (isDaily) {
      if (!isValidDateStr(next.startDate) || !isValidDateStr(next.endDate)) {
        return { error: `Daily task "${next.title || 'Untitled'}" requires valid startDate and endDate (YYYY-MM-DD)` };
      }
      if (next.endDate < next.startDate) {
        return { error: `Daily task "${next.title || 'Untitled'}" endDate cannot be before startDate` };
      }
      if (!next.deadline) {
        next.deadline = next.endDate;
      }
      next.dismissed = Boolean(next.dismissed);
      if (next.dismissed) {
        if (!isValidDateStr(next.dismissedAt)) {
          return { error: `Dismissed daily task "${next.title || 'Untitled'}" requires a valid dismissedAt (YYYY-MM-DD)` };
        }
      } else {
        delete next.dismissedAt;
      }
    } else {
      next.dismissed = false;
      delete next.dismissedAt;
      if (next.startDate && !isValidDateStr(next.startDate)) delete next.startDate;
      if (next.endDate && !isValidDateStr(next.endDate)) delete next.endDate;
    }

    normalized.push(next);
  }

  return { tasks: normalized };
}

// @route   POST /api/dashboard
// @desc    Create or update the authenticated user's study planner data
// @access  Private (Protected by JWT)
router.post('/', auth, async (req, res) => {
  const { tasks, pomodoroSettings } = req.body || {};

  if (tasks !== undefined && !Array.isArray(tasks)) {
    return res.status(400).json({ msg: 'tasks must be an array' });
  }

  const normalizedResult = normalizeIncomingTasks(tasks || []);
  if (normalizedResult.error) {
    return res.status(400).json({ msg: normalizedResult.error });
  }

  try {
    // Find the document by userId and update it, or create a new one if it doesn't exist
    const updatedData = await StudyData.findOneAndUpdate(
      { userId: req.user.id },
      {
        $set: {
          tasks: normalizedResult.tasks,
          pomodoroSettings: pomodoroSettings || { workDuration: 1500, breakDuration: 300 }
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    // Invalidate all Redis dashboard cache keys for this user
    if (isRedisReady()) {
      try {
        const redisClient = getClient();
        let cursor = '0';
        const pattern = `user:dashboard:${req.user.id}:*`;
        do {
          const reply = await redisClient.scan(cursor, { MATCH: pattern, COUNT: 100 });
          cursor = reply.cursor;
          const keys = reply.keys;
          if (keys && keys.length > 0) {
            await redisClient.del(keys);
          }
        } while (cursor !== '0');
      } catch (redisErr) {
        console.error('Redis cache invalidation failed:', redisErr.message);
      }
    }

    return res.json(updatedData);
  } catch (err) {
    console.error(`POST /api/dashboard error: ${err.message}`);
    return res.status(500).json({ msg: 'Server error saving study planner data' });
  }
});

module.exports = router;
