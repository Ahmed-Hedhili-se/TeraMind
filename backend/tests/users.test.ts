import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { cleanupTestData, closeConnections, registerUser, testEmail, TEST_DOMAIN, waitForRedis } from './helpers';

beforeAll(waitForRedis);

afterAll(async () => {
  await prisma.contactMessage.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
  await cleanupTestData();
  await closeConnections();
});

describe('Profile /api/users/me', () => {
  it('returns and updates the profile', async () => {
    const { token, email } = await registerUser('profile');
    const me = await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`);
    expect(me.body.user.email).toBe(email);

    const newEmail = testEmail('profile-new');
    const res = await request(app)
      .put('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: newEmail.toUpperCase(), firstName: ' Jane ', lastName: 'Doe' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: newEmail, firstName: 'Jane', lastName: 'Doe' });
  });

  it('refuses an email used by another account', async () => {
    const first = await registerUser('taken');
    const second = await registerUser('taker');
    const res = await request(app)
      .put('/api/users/me')
      .set('Authorization', `Bearer ${second.token}`)
      .send({ email: first.email, firstName: 'A', lastName: 'B' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('changes the password only with the right current password', async () => {
    const { token, email, password } = await registerUser('password');
    const wrong = await request(app)
      .put('/api/users/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'not-the-one', newPassword: 'BrandNew123' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe('WRONG_PASSWORD');

    const ok = await request(app)
      .put('/api/users/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: password, newPassword: 'BrandNew123' });
    expect(ok.body).toEqual({ success: true });

    const login = await request(app).post('/api/auth/login').send({ email, password: 'BrandNew123' });
    expect(login.status).toBe(200);
  });
});

describe('POST /api/contact', () => {
  it('stores a valid message and validates fields', async () => {
    const ok = await request(app)
      .post('/api/contact')
      .send({ name: 'Test', email: testEmail('contact'), subject: 'Hello', message: 'I would like a quote.' });
    expect(ok.status).toBe(201);
    expect(ok.body).toEqual({ success: true, id: expect.any(Number) });

    const bad = await request(app).post('/api/contact').send({ name: '', email: 'nope', subject: 'x', message: 'short' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.map((d: { field: string }) => d.field).sort()).toEqual(['email', 'message', 'name']);
  });
});

describe('POST /api/recommendations', () => {
  it('estimates the VRAM and recommends the cheapest configuration within budget', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ modelType: 'LLM', parametersBillions: 7, mode: 'INFERENCE', budgetPerHour: 5 });
    expect(res.status).toBe(200);
    expect(res.body.requiredVramGb).toBe(16.8); // 7 × 2 octets × 1,2
    expect(res.body.recommendation.withinBudget).toBe(true);
    expect(res.body.alternatives.length).toBeLessThanOrEqual(2);
    expect(res.body.explanation).toContain('A 7B LLM in inference needs about 16.8 GB of VRAM.');
  });

  it('returns no recommendation when even 8 GPUs are not enough', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ modelType: 'DIFFUSION', parametersBillions: 2000, mode: 'TRAINING', budgetPerHour: 1 });
    expect(res.body.recommendation).toBeNull();
    expect(res.body.alternatives).toEqual([]);
    expect(res.body.explanation).toContain('Contact our team for a custom cluster.');
  });
});
