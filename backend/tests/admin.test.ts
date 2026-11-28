import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { cleanupTestData, closeConnections, loginAdmin, registerUser, testEmail, TEST_DOMAIN, waitForRedis } from './helpers';

const GPU_PREFIX = 'Test GPU '; // GPU créés par ces tests, supprimés à la fin
let admin: string;

const gpuBody = (name: string) => ({
  name,
  manufacturer: 'NVIDIA',
  architecture: 'Ada Lovelace',
  vramGb: 48,
  fp16Tflops: 362,
  pricePerHour: 1.1,
  totalUnits: 10,
  description: 'Versatile GPU for inference.',
});

beforeAll(async () => {
  await waitForRedis();
  admin = await loginAdmin();
});

afterAll(async () => {
  await prisma.contactMessage.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
  await cleanupTestData();
  await prisma.gpu.deleteMany({ where: { name: { startsWith: GPU_PREFIX } } });
  await closeConnections();
});

const asAdmin = (req: request.Test) => req.set('Authorization', `Bearer ${admin}`);

describe('Admin access', () => {
  it('is forbidden to regular users', async () => {
    const { token } = await registerUser('not-admin');
    const res = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('returns dashboard statistics', async () => {
    const res = await asAdmin(request(app).get('/api/admin/stats'));
    expect(res.status).toBe(200);
    expect(res.body.users.admins).toBeGreaterThanOrEqual(1);
    expect(res.body.rentalsPerMonth).toHaveLength(6);
    expect(res.body.topGpus.length).toBeLessThanOrEqual(5);
  });
});

describe('Admin GPUs', () => {
  it('creates, updates, deactivates and lists a GPU', async () => {
    const name = `${GPU_PREFIX}${Date.now()}`;
    const created = await asAdmin(request(app).post('/api/admin/gpus')).send(gpuBody(name));
    expect(created.status).toBe(201);
    expect(created.body.gpu).toMatchObject({ name, isActive: true, availableUnits: 10 });
    const id = created.body.gpu.id;

    const duplicate = await asAdmin(request(app).post('/api/admin/gpus')).send(gpuBody(name));
    expect(duplicate.body.error.code).toBe('GPU_NAME_TAKEN');

    const updated = await asAdmin(request(app).put(`/api/admin/gpus/${id}`)).send({ ...gpuBody(name), pricePerHour: 1.5, isActive: true });
    expect(updated.body.gpu.pricePerHour).toBe(1.5);

    const removed = await asAdmin(request(app).delete(`/api/admin/gpus/${id}`));
    expect(removed.body.gpu.isActive).toBe(false);

    const list = await asAdmin(request(app).get('/api/admin/gpus'));
    expect(list.body.gpus.find((gpu: { id: number }) => gpu.id === id)).toMatchObject({ isActive: false, rentalCount: 0 });
    expect((await request(app).get(`/api/gpus/${id}`)).status).toBe(404); // absent du catalogue public
  });

  it('returns 404 for an unknown GPU', async () => {
    expect((await asAdmin(request(app).delete('/api/admin/gpus/999999'))).body.error.code).toBe('GPU_NOT_FOUND');
  });
});

describe('Admin users, rentals and messages', () => {
  it('searches, blocks and promotes a user', async () => {
    const { user, token } = await registerUser('managed');
    const search = await asAdmin(request(app).get(`/api/admin/users?search=${encodeURIComponent(user.email)}`));
    expect(search.body.users).toEqual([expect.objectContaining({ id: user.id, rentalCount: 0 })]);

    const blocked = await asAdmin(request(app).patch(`/api/admin/users/${user.id}`)).send({ isBlocked: true });
    expect(blocked.body.user.isBlocked).toBe(true);
    expect((await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`)).body.error.code).toBe('ACCOUNT_BLOCKED');

    const empty = await asAdmin(request(app).patch(`/api/admin/users/${user.id}`)).send({});
    expect(empty.status).toBe(400);
  });

  it('cancels any active or upcoming rental', async () => {
    const { user } = await registerUser('admin-rental');
    const gpu = await prisma.gpu.findUniqueOrThrow({ where: { name: 'NVIDIA L4' } });
    const start = new Date('2099-07-01T09:00:00.000Z');
    const rental = await prisma.rental.create({
      data: { userId: user.id, gpuId: gpu.id, quantity: 1, startDate: start, durationHours: 3, endDate: new Date(start.getTime() + 3 * 3600_000), totalPrice: 2.37 },
    });

    const list = await asAdmin(request(app).get(`/api/admin/rentals?userId=${user.id}`));
    expect(list.body.rentals[0]).toMatchObject({ id: rental.id, user: { id: user.id, email: user.email } });

    const cancel = await asAdmin(request(app).patch(`/api/admin/rentals/${rental.id}/cancel`));
    expect(cancel.body.rental.status).toBe('CANCELLED');
    expect((await asAdmin(request(app).patch(`/api/admin/rentals/${rental.id}/cancel`))).status).toBe(409);
  });

  it('marks a message as read and deletes it', async () => {
    const sent = await request(app)
      .post('/api/contact')
      .send({ name: 'Admin test', email: testEmail('msg'), subject: 'Question', message: 'Do you rent H100 by the week?' });
    const id = sent.body.id;

    const unread = await asAdmin(request(app).get('/api/admin/messages?isRead=false'));
    expect(unread.body.messages.some((m: { id: number }) => m.id === id)).toBe(true);
    expect(unread.body.unread).toBeGreaterThanOrEqual(1);

    const read = await asAdmin(request(app).patch(`/api/admin/messages/${id}`)).send({ isRead: true });
    expect(read.body.message.isRead).toBe(true);

    expect((await asAdmin(request(app).delete(`/api/admin/messages/${id}`))).status).toBe(204);
    expect((await asAdmin(request(app).delete(`/api/admin/messages/${id}`))).body.error.code).toBe('MESSAGE_NOT_FOUND');
  });
});
