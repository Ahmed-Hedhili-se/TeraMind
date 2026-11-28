import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { cleanupTestData, closeConnections, registerUser, waitForRedis } from './helpers';

const START = '2099-05-01T09:00:00.000Z'; // loin dans le futur : aucun conflit avec les données de démo
let mi300Id: number;
let v100Id: number;
let token: string;

beforeAll(async () => {
  await waitForRedis();
  mi300Id = (await prisma.gpu.findUniqueOrThrow({ where: { name: 'AMD Instinct MI300X' } })).id;
  v100Id = (await prisma.gpu.findUniqueOrThrow({ where: { name: 'NVIDIA V100 32GB' } })).id;
  token = (await registerUser('rental')).token;
});

afterAll(async () => {
  await cleanupTestData();
  await closeConnections();
});

const book = (body: object, auth = token) =>
  request(app).post('/api/rentals').set('Authorization', `Bearer ${auth}`).send(body);

describe('POST /api/rentals', () => {
  it('requires authentication', async () => {
    const res = await request(app).post('/api/rentals').send({});
    expect(res.status).toBe(401);
  });

  it('creates a rental with a server-side price and end date', async () => {
    const res = await book({ gpuId: mi300Id, quantity: 2, startDate: START, durationHours: 10 });
    expect(res.status).toBe(201);
    expect(res.body.rental).toMatchObject({
      quantity: 2,
      durationHours: 10,
      endDate: '2099-05-01T19:00:00.000Z',
      totalPrice: 69.8,
      status: 'UPCOMING',
      cancelledAt: null,
      gpu: { id: mi300Id, name: 'AMD Instinct MI300X' },
    });
  });

  it('refuses more units than available on the period', async () => {
    const res = await book({ gpuId: mi300Id, quantity: 3, startDate: START, durationHours: 5 }); // 4 unités, 2 déjà prises
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_ENOUGH_UNITS');
  });

  it('refuses an inactive GPU, an unknown GPU and a past date', async () => {
    expect((await book({ gpuId: v100Id, quantity: 1, startDate: START, durationHours: 1 })).body.error.code).toBe('GPU_INACTIVE');
    expect((await book({ gpuId: 999999, quantity: 1, startDate: START, durationHours: 1 })).body.error.code).toBe('GPU_NOT_FOUND');
    const past = await book({ gpuId: mi300Id, quantity: 1, startDate: '2020-01-01T00:00:00.000Z', durationHours: 1 });
    expect(past.status).toBe(400);
    expect(past.body.error.details[0].field).toBe('startDate');
  });
});

describe('GET /api/rentals/me and PATCH /api/rentals/:id/cancel', () => {
  it('lists only my rentals, filters by status and cancels an upcoming one', async () => {
    const other = await registerUser('rental-other');
    await book({ gpuId: mi300Id, quantity: 1, startDate: '2099-06-01T09:00:00.000Z', durationHours: 2 }, other.token);

    const list = await request(app).get('/api/rentals/me?status=UPCOMING').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    const id = list.body.rentals[0].id;

    const stranger = await request(app).patch(`/api/rentals/${id}/cancel`).set('Authorization', `Bearer ${other.token}`);
    expect(stranger.status).toBe(404); // la location d'un autre utilisateur est introuvable

    const cancel = await request(app).patch(`/api/rentals/${id}/cancel`).set('Authorization', `Bearer ${token}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.rental.status).toBe('CANCELLED');
    expect(cancel.body.rental.cancelledAt).toEqual(expect.any(String));

    const again = await request(app).patch(`/api/rentals/${id}/cancel`).set('Authorization', `Bearer ${token}`);
    expect(again.body.error.code).toBe('RENTAL_NOT_CANCELLABLE');
  });

  it('rejects an unknown status filter', async () => {
    const res = await request(app).get('/api/rentals/me?status=LATE').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});
