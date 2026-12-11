
import { jest } from '@jest/globals';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-jest-suite-12345';
process.env.JWT_EXPIRES_IN = '1d';
process.env.GEMINI_API_KEY = 'test-gemini-key';
process.env.PINECONE_API_KEY = 'test-pinecone-key';
process.env.PINECONE_INDEX = 'test-index';
process.env.PINECONE_NAMESPACE = 'test-ns';
process.env.AI_RATE_LIMIT_MAX = '3';
process.env.AI_RATE_LIMIT_WINDOW_SECONDS = '60';

const generateObjectId = () => crypto.randomBytes(12).toString('hex');

export const dbStore = {
  users: [],
  tickets: [],
  comments: [],
  knowledge: [],
};

export const resetDbStore = () => {
  dbStore.users.length = 0;
  dbStore.tickets.length = 0;
  dbStore.comments.length = 0;
  dbStore.knowledge.length = 0;
};

const matchesFilter = (doc, filter = {}) => {
  for (const [key, val] of Object.entries(filter)) {
    if (key === '$or') {
      const orMatched = val.some((subFilter) => matchesFilter(doc, subFilter));
      if (!orMatched) return false;
      continue;
    }

    const docVal = doc[key];

    if (val instanceof RegExp) {
      if (!val.test(String(docVal ?? ''))) return false;
    } else if (val && typeof val === 'object' && '$in' in val) {
      if (!val.$in.includes(docVal)) return false;
    } else if (val !== undefined) {
      if (String(docVal ?? '') !== String(val ?? '')) return false;
    }
  }

  return true;
};

const populateDoc = (doc, fieldsToPopulate) => {
  if (!doc) return null;

  const copy = { ...doc };

  for (const { field } of fieldsToPopulate) {
    if (
      (field === 'createdBy' ||
        field === 'assignedTo' ||
        field === 'author' ||
        field === 'uploadedBy') &&
      copy[field]
    ) {
      const refId = typeof copy[field] === 'object' ? copy[field]._id : copy[field];

      const user = dbStore.users.find(
        (u) => String(u._id) === String(refId)
      );

      if (user) {
        copy[field] = {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
        };
      }
    }
  }

  return copy;
};

const createQueryChain = (resolver) => {
  const state = {
    populates: [],
    sortSpec: null,
    skipVal: 0,
    limitVal: null,
    selectSpec: null,
  };

  const chain = {
    populate(field, select) {
      state.populates.push({ field, select });
      return chain;
    },

    sort(sortSpec) {
      state.sortSpec = sortSpec;
      return chain;
    },

    skip(n) {
      state.skipVal = n;
      return chain;
    },

    limit(n) {
      state.limitVal = n;
      return chain;
    },

    select(spec) {
      state.selectSpec = spec;
      return chain;
    },

    then(resolve, reject) {
      Promise.resolve()
        .then(() => resolver(state))
        .then(resolve, reject);
    },
  };

  return chain;
};

const wrapUserDoc = (raw) => {
  if (!raw) return null;

  const doc = {
    ...raw,

    async comparePassword(candidate) {
      return bcrypt.compare(candidate, raw.passwordHash);
    },

    async save() {
      raw.name = doc.name;
      raw.role = doc.role;
      raw.department = doc.department;
      raw.isActive = doc.isActive;
      raw.updatedAt = new Date();

      return wrapUserDoc(raw);
    },

    toJSON() {
      const clone = { ...raw };
      delete clone.passwordHash;
      return clone;
    },
  };

  return doc;
};

const wrapTicketDoc = (raw, populatedOverrides = null) => {
  if (!raw) return null;

  const doc = {
    ...raw,
    ...(populatedOverrides || {}),

    async save() {
      raw.title = doc.title;
      raw.description = doc.description;
      raw.category = doc.category;
      raw.priority = doc.priority;
      raw.status = doc.status;
      raw.assignedTo = doc.assignedTo;
      raw.updatedAt = new Date();

      return wrapTicketDoc(raw);
    },

    toJSON() {
      return { ...raw, ...(populatedOverrides || {}) };
    },
  };

  return doc;
};

export const mockRedisState = {
  ready: true,
  store: new Map(),
  shouldThrow: false,
};

export const resetRedisMock = () => {
  mockRedisState.ready = true;
  mockRedisState.shouldThrow = false;
  mockRedisState.store.clear();
};

export const mockGeminiFns = {
  embedContent: jest.fn(),
  generateContent: jest.fn(),
};

export const mockPineconeFns = {
  upsert: jest.fn(),
  search: jest.fn(),
  delete: jest.fn(),
};

export const setupTestMocks = async () => {
  await jest.unstable_mockModule('../../models/User.js', () => ({
    USER_ROLES: ['user', 'technician', 'admin'],

    User: {
      findOne: (filter) =>
        createQueryChain((state) => {
          const found = dbStore.users.find((u) =>
            matchesFilter(u, filter)
          );

          if (!found) return null;

          const wrapped = wrapUserDoc(found);

          if (!state.selectSpec?.includes('+passwordHash')) {
            delete wrapped.passwordHash;
          }

          return wrapped;
        }),

      findById: (id) =>
        createQueryChain(() => {
          const found = dbStore.users.find(
            (u) => String(u._id) === String(id)
          );

          return wrapUserDoc(found);
        }),

      find: (filter = {}) =>
        createQueryChain((state) => {
          let results = dbStore.users.filter((u) =>
            matchesFilter(u, filter)
          );

          if (state.skipVal) {
            results = results.slice(state.skipVal);
          }

          if (state.limitVal) {
            results = results.slice(0, state.limitVal);
          }

          return results.map((u) => wrapUserDoc(u).toJSON());
        }),

      countDocuments: async (filter = {}) =>
        dbStore.users.filter((u) => matchesFilter(u, filter)).length,

      create: async (data) => {
        const now = new Date();

        const record = {
          _id: generateObjectId(),
          isActive: true,
          department: 'General',
          role: 'user',
          ...data,
          createdAt: now,
          updatedAt: now,
        };

        dbStore.users.push(record);

        return wrapUserDoc(record);
      },

      findByIdAndDelete: async (id) => {
        const idx = dbStore.users.findIndex(
          (u) => String(u._id) === String(id)
        );

        if (idx === -1) return null;

        const [removed] = dbStore.users.splice(idx, 1);

        return removed;
      },
    },
  }));

  await jest.unstable_mockModule('../../models/Ticket.js', () => ({
    TICKET_CATEGORIES: [
      'Network',
      'Hardware',
      'Software',
      'Account and Login',
      'Printer',
      'Other',
    ],

    TICKET_PRIORITIES: ['Low', 'Medium', 'High'],

    TICKET_STATUSES: [
      'Open',
      'In Progress',
      'Resolved',
      'Closed',
    ],

    Ticket: {
      create: async (data) => {
        const now = new Date();

        const record = {
          _id: generateObjectId(),
          priority: 'Medium',
          status: 'Open',
          assignedTo: null,
          ...data,
          createdAt: now,
          updatedAt: now,
        };

        dbStore.tickets.push(record);

        return wrapTicketDoc(record);
      },

      find: (filter = {}) =>
        createQueryChain((state) => {
          let results = dbStore.tickets.filter((t) =>
            matchesFilter(t, filter)
          );

          if (state.sortSpec?.createdAt === -1) {
            results = [...results].sort(
              (a, b) =>
                new Date(b.createdAt) - new Date(a.createdAt)
            );
          }

          if (state.skipVal) {
            results = results.slice(state.skipVal);
          }

          if (state.limitVal) {
            results = results.slice(0, state.limitVal);
          }

          return results.map((t) =>
            populateDoc(t, state.populates)
          );
        }),

      findOne: (filter = {}) =>
        createQueryChain((state) => {
          const found = dbStore.tickets.find((t) =>
            matchesFilter(t, filter)
          );

          if (!found) return null;

          const populated = populateDoc(found, state.populates);

          return wrapTicketDoc(found, populated);
        }),

      findById: (id) =>
        createQueryChain((state) => {
          const found = dbStore.tickets.find(
            (t) => String(t._id) === String(id)
          );

          if (!found) return null;

          const populated = populateDoc(found, state.populates);

          return wrapTicketDoc(found, populated);
        }),

      countDocuments: async (filter = {}) =>
        dbStore.tickets.filter((t) => matchesFilter(t, filter)).length,

      aggregate: async (pipeline) => {
        const matchStage =
          pipeline.find((s) => s.$match)?.$match || {};

        const filtered = dbStore.tickets.filter((t) =>
          matchesFilter(t, matchStage)
        );

        const counts = new Map();

        for (const t of filtered) {
          counts.set(
            t.category,
            (counts.get(t.category) || 0) + 1
          );
        }

        return Array.from(counts.entries()).map(
          ([_id, count]) => ({ _id, count })
        );
      },

      deleteOne: async (filter) => {
        const idx = dbStore.tickets.findIndex((t) =>
          matchesFilter(t, filter)
        );

        if (idx !== -1) {
          dbStore.tickets.splice(idx, 1);
        }

        return { deletedCount: idx !== -1 ? 1 : 0 };
      },
    },
  }));

  await jest.unstable_mockModule('../../models/Comment.js', () => ({
    Comment: {
      create: async (data) => {
        const now = new Date();

        const record = {
          _id: generateObjectId(),
          isResolution: false,
          ...data,
          createdAt: now,
          updatedAt: now,
        };

        dbStore.comments.push(record);

        return record;
      },

      find: (filter = {}) =>
        createQueryChain((state) => {
          const results = dbStore.comments.filter((c) =>
            matchesFilter(c, filter)
          );

          return results.map((c) =>
            populateDoc(c, state.populates)
          );
        }),

      findById: (id) =>
        createQueryChain((state) => {
          const found = dbStore.comments.find(
            (c) => String(c._id) === String(id)
          );

          return populateDoc(found, state.populates);
        }),

      deleteMany: async (filter) => {
        const before = dbStore.comments.length;

        for (let i = dbStore.comments.length - 1; i >= 0; i -= 1) {
          if (matchesFilter(dbStore.comments[i], filter)) {
            dbStore.comments.splice(i, 1);
          }
        }

        return {
          deletedCount: before - dbStore.comments.length,
        };
      },
    },
  }));

  await jest.unstable_mockModule('../../models/KnowledgeBase.js', () => ({
    KnowledgeBase: {
      create: async (data) => {
        const now = new Date();

        const record = {
          _id: generateObjectId(),
          ...data,
          createdAt: now,
          updatedAt: now,
        };

        dbStore.knowledge.push(record);

        return record;
      },

      find: (filter = {}) =>
        createQueryChain((state) =>
          dbStore.knowledge
            .filter((k) => matchesFilter(k, filter))
            .map((k) => populateDoc(k, state.populates))
        ),

      findById: (id) =>
        createQueryChain((state) => {
          const found = dbStore.knowledge.find(
            (k) => String(k._id) === String(id)
          );

          return populateDoc(found, state.populates);
        }),

      countDocuments: async (filter = {}) =>
        dbStore.knowledge.filter((k) =>
          matchesFilter(k, filter)
        ).length,

      deleteOne: async (filter) => {
        const idx = dbStore.knowledge.findIndex((k) =>
          matchesFilter(k, filter)
        );

        if (idx !== -1) {
          dbStore.knowledge.splice(idx, 1);
        }

        return { deletedCount: idx !== -1 ? 1 : 0 };
      },
    },
  }));

  await jest.unstable_mockModule('../../config/redis.js', () => ({
    connectRedis: async () => null,
    disconnectRedis: async () => { },
    isRedisReady: () => mockRedisState.ready,

    getRedisClient: () => {
      if (!mockRedisState.ready) return null;

      return {
        isOpen: true,

        async get(key) {
          if (mockRedisState.shouldThrow) {
            throw new Error('Redis connection lost');
          }

          return mockRedisState.store.get(key) ?? null;
        },

        async set(key, value) {
          if (mockRedisState.shouldThrow) {
            throw new Error('Redis connection lost');
          }

          mockRedisState.store.set(key, value);

          return 'OK';
        },

        async keys(pattern) {
          if (mockRedisState.shouldThrow) {
            throw new Error('Redis connection lost');
          }

          const prefix = pattern.replace('*', '');

          return Array.from(mockRedisState.store.keys()).filter(
            (k) => k.startsWith(prefix)
          );
        },

        async del(keys) {
          if (mockRedisState.shouldThrow) {
            throw new Error('Redis connection lost');
          }

          const list = Array.isArray(keys) ? keys : [keys];

          list.forEach((k) => mockRedisState.store.delete(k));

          return list.length;
        },

        async incr(key) {
          if (mockRedisState.shouldThrow) {
            throw new Error('Redis connection lost');
          }

          const next =
            (Number(mockRedisState.store.get(key)) || 0) + 1;

          mockRedisState.store.set(key, String(next));

          return next;
        },

        async expire() {
          if (mockRedisState.shouldThrow) {
            throw new Error('Redis connection lost');
          }

          return 1;
        },

        async ttl() {
          if (mockRedisState.shouldThrow) {
            throw new Error('Redis connection lost');
          }

          return 45;
        },
      };
    },
  }));

  await jest.unstable_mockModule('../../config/gemini.js', () => ({
    getGeminiClient: () => ({
      models: {
        embedContent: mockGeminiFns.embedContent,
        generateContent: mockGeminiFns.generateContent,
      },
    }),
  }));

  await jest.unstable_mockModule('../../config/pinecone.js', () => ({
    getPineconeNamespace: () => ({
      documents: {
        upsert: mockPineconeFns.upsert,
        search: mockPineconeFns.search,
        delete: mockPineconeFns.delete,
      },
    }),
  }));
};
