import request from 'supertest';
import {
  resetDbStore,
  resetRedisMock,
  setupTestMocks,
} from './helpers/mockSetup.js';

await setupTestMocks();
const { default: app } = await import('../app.js');

describe('Authentication & Input Validation', () => {
  beforeEach(() => {
    resetDbStore();
    resetRedisMock();
  });

  it('registers a new user and returns a JWT token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@college.edu',
      password: 'Password123!',
      department: 'Computer Science',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('alice@college.edu');
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@college.edu',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'alice@college.edu',
      password: 'Password123!',
    });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for invalid registration and login input', async () => {
    const badRegister = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(badRegister.statusCode).toBe(400);
    expect(badRegister.body.success).toBe(false);
    expect(Array.isArray(badRegister.body.details)).toBe(true);

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'bad-email',
      password: '',
    });

    expect(badLogin.statusCode).toBe(400);
    expect(badLogin.body.success).toBe(false);
  });

  it('logs in with valid credentials and rejects wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Smith',
      email: 'bob@college.edu',
      password: 'SecretPass99!',
    });

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'bob@college.edu',
      password: 'SecretPass99!',
    });

    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.token).toBeTruthy();

    const failRes = await request(app).post('/api/auth/login').send({
      email: 'bob@college.edu',
      password: 'WrongPassword',
    });

    expect(failRes.statusCode).toBe(401);
  });

  it('enforces JWT authentication on /api/auth/me', async () => {
    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.statusCode).toBe(401);

    const badToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badToken.statusCode).toBe(401);

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Cara Lee',
      email: 'cara@college.edu',
      password: 'Password123!',
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${regRes.body.token}`);

    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.user.email).toBe('cara@college.edu');
  });
});
