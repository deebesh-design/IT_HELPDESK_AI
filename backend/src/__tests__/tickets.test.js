import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  dbStore,
  resetDbStore,
  resetRedisMock,
  setupTestMocks,
} from './helpers/mockSetup.js';

await setupTestMocks();
const { default: app } = await import('../app.js');
const { User } = await import('../models/User.js');

const createAccountAndToken = async ({ name, email, role }) => {
  const passwordHash = await bcrypt.hash('Password123!', 10);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    department: 'IT',
  });
  const token = jwt.sign(
    { userId: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );
  return { user, token };
};

describe('Tickets, Role Restrictions, Assignment & Status Updates', () => {
  let userA;
  let userB;
  let technician;
  let admin;

  beforeEach(async () => {
    resetDbStore();
    resetRedisMock();
    userA = await createAccountAndToken({
      name: 'User One',
      email: 'user1@college.edu',
      role: 'user',
    });
    userB = await createAccountAndToken({
      name: 'User Two',
      email: 'user2@college.edu',
      role: 'user',
    });
    technician = await createAccountAndToken({
      name: 'Tech One',
      email: 'tech1@college.edu',
      role: 'technician',
    });
    admin = await createAccountAndToken({
      name: 'Admin One',
      email: 'admin1@college.edu',
      role: 'admin',
    });
  });

  it('creates a ticket and validates invalid ticket input', async () => {
    const badRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Hi',
        description: 'Short',
        category: 'InvalidCategory',
      });
    expect(badRes.statusCode).toBe(400);

    const okRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Campus Wi-Fi disconnects every 5 minutes',
        description: 'My laptop keeps dropping from Campus-WiFi on the 3rd floor lab.',
        category: 'Network',
        priority: 'High',
      });

    expect(okRes.statusCode).toBe(201);
    expect(okRes.body.ticket.ticketId).toMatch(/^TKT-/);
    expect(okRes.body.ticket.status).toBe('Open');
  });

  it('scopes ticket retrieval by role and blocks unauthorized ticket access', async () => {
    const created = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Printer paper jam in Library',
        description: 'The second floor printer shows error E-04 and paper jam.',
        category: 'Printer',
      });

    const ticketMongoId = created.body.ticket._id;

    // User B cannot see User A's ticket in list or by ID
    const listB = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(listB.statusCode).toBe(200);
    expect(listB.body.tickets).toHaveLength(0);

    const viewB = await request(app)
      .get(`/api/tickets/${ticketMongoId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(viewB.statusCode).toBe(403);

    // Unassigned technician cannot view unassigned ticket
    const techView = await request(app)
      .get(`/api/tickets/${ticketMongoId}`)
      .set('Authorization', `Bearer ${technician.token}`);
    expect(techView.statusCode).toBe(403);

    // Admin can retrieve all tickets
    const adminList = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminList.statusCode).toBe(200);
    expect(adminList.body.tickets).toHaveLength(1);
  });

  it('enforces role restrictions on admin/technician actions', async () => {
    const created = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Cannot log into email portal',
        description: 'Password reset link returns 403 unauthorized error.',
        category: 'Account and Login',
      });

    const id = created.body.ticket._id;

    // Regular user cannot assign tickets, update status, or list users
    const assignAttempt = await request(app)
      .patch(`/api/tickets/${id}/assign`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ technicianId: technician.user._id });
    expect(assignAttempt.statusCode).toBe(403);

    const statusAttempt = await request(app)
      .patch(`/api/tickets/${id}/status`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ status: 'Resolved' });
    expect(statusAttempt.statusCode).toBe(403);

    const usersAttempt = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${technician.token}`);
    expect(usersAttempt.statusCode).toBe(403);
  });

  it('allows admin to assign ticket and assigned technician to update status with resolution comment', async () => {
    const created = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'VPN client fails with error 809',
        description: 'Connecting from dorm network fails immediately with error 809.',
        category: 'Network',
      });

    const id = created.body.ticket._id;

    const assignRes = await request(app)
      .patch(`/api/tickets/${id}/assign`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ technicianId: technician.user._id });

    expect(assignRes.statusCode).toBe(200);
    expect(assignRes.body.ticket.assignedTo._id).toBe(technician.user._id);

    const statusRes = await request(app)
      .patch(`/api/tickets/${id}/status`)
      .set('Authorization', `Bearer ${technician.token}`)
      .send({
        status: 'Resolved',
        resolutionComment: 'Enabled UDP ports 500 and 4500 on VPN profile.',
      });

    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.body.ticket.status).toBe('Resolved');
    expect(statusRes.body.comments).toHaveLength(1);
    expect(statusRes.body.comments[0].isResolution).toBe(true);
    expect(dbStore.comments).toHaveLength(1);
  });
});
