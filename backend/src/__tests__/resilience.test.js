
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  mockGeminiFns,
  mockPineconeFns,
  mockRedisState,
  resetDbStore,
  resetRedisMock,
  setupTestMocks,
} from './helpers/mockSetup.js';

await setupTestMocks();
const { default: app } = await import('../app.js');
const { User } = await import('../models/User.js');

const createUserWithToken = async (role = 'user') => {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const user = await User.create({
    name: `${role} tester`,
    email: `${role}-${Math.random()}@college.edu`,
    passwordHash,
    role,
  });

  const token = jwt.sign(
    { userId: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

  return { user, token };
};

describe('Redis Caching/Rate-Limiting & AI/RAG Failure Resilience', () => {
  let userAuth;

  beforeEach(async () => {
    resetDbStore();
    resetRedisMock();

    mockGeminiFns.generateContent.mockReset();
    mockPineconeFns.search.mockReset();
    mockPineconeFns.upsert.mockReset();
    mockPineconeFns.delete.mockReset();

    userAuth = await createUserWithToken('user');
  });

  it('caches dashboard stats in Redis and invalidates on ticket creation', async () => {
    const first = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userAuth.token}`);

    expect(first.statusCode).toBe(200);
    expect(first.body.cached).toBe(false);
    expect(first.body.stats.total).toBe(0);

    const second = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userAuth.token}`);

    expect(second.statusCode).toBe(200);
    expect(second.body.cached).toBe(true);

    // Creating a ticket should invalidate the cache.
    await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userAuth.token}`)
      .send({
        title: 'Monitor flickering',
        description: 'External monitor connected over HDMI flickers randomly.',
        category: 'Hardware',
      });

    const third = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userAuth.token}`);

    expect(third.statusCode).toBe(200);
    expect(third.body.cached).toBe(false);
    expect(third.body.stats.total).toBe(1);
  });

  it('handles Redis failures gracefully without crashing dashboard or AI endpoints', async () => {
    mockRedisState.shouldThrow = true;

    const dashRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userAuth.token}`);

    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.cached).toBe(false);

    mockPineconeFns.search.mockResolvedValue({ matches: [] });

    const aiRes = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${userAuth.token}`)
      .send({ question: 'Why does my campus printer say offline?' });

    expect(aiRes.statusCode).toBe(200);
    expect(aiRes.headers['x-ratelimit-mode']).toBe('fallback-error');
  });

  it('enforces Redis-backed rate limiting on AI troubleshooting requests', async () => {
    mockPineconeFns.search.mockResolvedValue({ matches: [] });

    for (let i = 0; i < 3; i += 1) {
      const ok = await request(app)
        .post('/api/ai/ask')
        .set('Authorization', `Bearer ${userAuth.token}`)
        .send({ question: 'How do I reset my campus VPN password?' });

      expect(ok.statusCode).toBe(200);
    }

    const blocked = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${userAuth.token}`)
      .send({ question: 'One more request should be rate limited' });

    expect(blocked.statusCode).toBe(429);
    expect(blocked.body.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('handles Gemini failure gracefully with 503', async () => {
    // Return a relevant document so the RAG service actually calls Gemini.
    mockPineconeFns.search.mockResolvedValue({
      matches: [
        {
          _id: 'doc1_chunk_0',
          _score: 0.89,
          documentId: 'doc1',
          title: 'Wi-Fi Setup Guide',
          fileName: 'wifi-guide.txt',
          category: 'Network',
          chunkIndex: 0,
          chunk_text:
            'Restart the Wi-Fi adapter and reconnect to the campus network.',
        },
      ],
    });

    mockGeminiFns.generateContent.mockRejectedValue(
      new Error('Gemini quota exceeded')
    );

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${userAuth.token}`)
      .send({ question: 'How do I connect to eduroam Wi-Fi?' });

    expect(res.statusCode).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Gemini/i);
  });

  it('handles Pinecone failure gracefully with 503', async () => {
    mockPineconeFns.search.mockRejectedValue(
      new Error('Pinecone timeout')
    );

    const askRes = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${userAuth.token}`)
      .send({ question: 'How do I fix DNS error on Windows?' });

    expect(askRes.statusCode).toBe(503);
    expect(askRes.body.success).toBe(false);
    expect(askRes.body.message).toMatch(/Pinecone/i);

    const retrieveRes = await request(app)
      .post('/api/ai/retrieve')
      .set('Authorization', `Bearer ${userAuth.token}`)
      .send({ query: 'DNS error' });

    expect(retrieveRes.statusCode).toBe(503);
  });

  it('returns grounded AI steps and verified sources when relevant chunks are found', async () => {
    mockPineconeFns.search.mockResolvedValue({
      matches: [
        {
          _id: 'doc1_chunk_0',
          _score: 0.89,
          documentId: 'doc1',
          title: 'Campus Wi-Fi Setup Guide',
          fileName: 'wifi-guide.txt',
          category: 'Network',
          chunkIndex: 0,
          chunk_text:
            'Forget Campus-WiFi, select PEAP authentication, and log in with student email.',
        },
      ],
    });

    mockGeminiFns.generateContent.mockResolvedValue({
      text: 'Follow these steps:\n1. Open Wi-Fi settings and forget Campus-WiFi.\n2. Reconnect using PEAP and your student email.',
    });

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${userAuth.token}`)
      .send({ question: 'How do I fix Campus-WiFi login issues?' });

    expect(res.statusCode).toBe(200);
    expect(res.body.hasKnowledgeMatch).toBe(true);
    expect(res.body.steps).toHaveLength(2);
    expect(res.body.sources).toHaveLength(1);
    expect(res.body.sources[0].title).toBe('Campus Wi-Fi Setup Guide');
  });

  it('does not invent sources when no relevant knowledge base documents exist', async () => {
    mockPineconeFns.search.mockResolvedValue({
      matches: [
        {
          _id: 'low_score',
          _score: 0.12,
          documentId: 'doc2',
          title: 'Unrelated Doc',
          fileName: 'other.txt',
          category: 'Other',
          chunkIndex: 0,
          chunk_text: 'Unrelated content.',
        },
      ],
    });

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${userAuth.token}`)
      .send({
        question: 'How do I configure a custom Linux kernel module?',
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.hasKnowledgeMatch).toBe(false);
    expect(res.body.sources).toHaveLength(0);
    expect(res.body.answer).toMatch(
      /does not contain suitable troubleshooting information/i
    );
    expect(mockGeminiFns.generateContent).not.toHaveBeenCalled();
  });
});
