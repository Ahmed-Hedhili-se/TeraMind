import { Prisma, User } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { CreateGpuInput, GpuInput, UserListQuery, UserUpdateInput } from '../schemas/admin.schema';
import { AdminRentalQuery } from '../schemas/rental.schema';
import { AppError } from '../utils/AppError';
import { isUniqueViolation } from '../utils/prismaErrors';
import { rentalStatus, toAdminRental, toGpu, toPrice, toPublicUser } from '../utils/serializers';
import { availableUnits, bookedUnitsByGpu, toPeriod } from './availability.service';
import { statusWhere } from './rental.service';

const DAY_MS = 24 * 60 * 60 * 1000;

/* ---------- Statistiques du tableau de bord ---------- */

export async function getStats() {
  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * DAY_MS);
  const firstMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)); // 1er jour du mois, il y a 5 mois

  const [users, admins, blocked, gpus, activeGpus, units, rentals, messages, unread] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: 'ADMIN' } }),
    prisma.user.count({ where: { isBlocked: true } }),
    prisma.gpu.count(),
    prisma.gpu.count({ where: { isActive: true } }),
    prisma.gpu.aggregate({ _sum: { totalUnits: true } }),
    prisma.rental.findMany({ include: { gpu: { select: { name: true } } } }),
    prisma.contactMessage.count(),
    prisma.contactMessage.count({ where: { isRead: false } }),
  ]);

  const byStatus = { upcoming: 0, active: 0, completed: 0, cancelled: 0 };
  let revenueTotal = 0;
  let revenue30 = 0;
  const top = new Map<number, { gpuId: number; name: string; rentalCount: number; revenue: number }>();
  const months = new Map<string, { month: string; count: number; revenue: number }>();

  for (let i = 0; i < 6; i++) { // prépare les 6 mois, même ceux sans location
    const d = new Date(Date.UTC(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + i, 1));
    const key = d.toISOString().slice(0, 7);
    months.set(key, { month: key, count: 0, revenue: 0 });
  }

  for (const rental of rentals) { // une seule passe sur les locations (volume modeste)
    const status = rentalStatus(rental, now);
    byStatus[status.toLowerCase() as keyof typeof byStatus]++;
    if (status === 'CANCELLED') continue; // le chiffre d'affaires ignore les annulations

    const price = Number(rental.totalPrice);
    revenueTotal += price;
    if (rental.startDate >= since30 && rental.startDate <= now) revenue30 += price;

    const entry = top.get(rental.gpuId) ?? { gpuId: rental.gpuId, name: rental.gpu.name, rentalCount: 0, revenue: 0 };
    entry.rentalCount++;
    entry.revenue += price;
    top.set(rental.gpuId, entry);

    const month = months.get(rental.startDate.toISOString().slice(0, 7));
    if (month) {
      month.count++;
      month.revenue += price;
    }
  }

  return {
    users: { total: users, admins, blocked },
    gpus: { total: gpus, active: activeGpus, totalUnits: units._sum.totalUnits ?? 0 },
    rentals: { total: rentals.length, ...byStatus },
    revenue: { total: toPrice(revenueTotal), last30Days: toPrice(revenue30) },
    messages: { total: messages, unread },
    topGpus: [...top.values()]
      .sort((a, b) => b.rentalCount - a.rentalCount || b.revenue - a.revenue)
      .slice(0, 5)
      .map((gpu) => ({ ...gpu, revenue: toPrice(gpu.revenue) })),
    rentalsPerMonth: [...months.values()].map((month) => ({ ...month, revenue: toPrice(month.revenue) })),
  };
}

/* ---------- GPU ---------- */

export async function listGpus() {
  const rows = await prisma.gpu.findMany({
    orderBy: [{ name: 'asc' }],
    include: { _count: { select: { rentals: true } } }, // rentalCount, annulations comprises
  });
  const booked = await bookedUnitsByGpu(rows.map((gpu) => gpu.id), toPeriod());
  const gpus = rows.map(({ _count, ...gpu }) => ({
    ...toGpu(gpu, availableUnits(gpu.totalUnits, booked.get(gpu.id) ?? 0)),
    rentalCount: _count.rentals,
  }));
  return { gpus, total: gpus.length };
}

export async function createGpu(input: CreateGpuInput) {
  const gpu = await prisma.gpu.create({ data: input }).catch(gpuNameTaken);
  return { gpu: toGpu(gpu, gpu.totalUnits) };
}

export async function updateGpu(id: number, input: GpuInput) {
  await ensureGpu(id);
  const gpu = await prisma.gpu.update({ where: { id }, data: input }).catch(gpuNameTaken);
  return { gpu: await withUnitsNow(gpu) };
}

export async function deactivateGpu(id: number) { // « suppression » douce : l'historique des locations est conservé
  await ensureGpu(id);
  const gpu = await prisma.gpu.update({ where: { id }, data: { isActive: false } });
  return { gpu: await withUnitsNow(gpu) };
}

async function ensureGpu(id: number) {
  const gpu = await prisma.gpu.findUnique({ where: { id }, select: { id: true } });
  if (!gpu) throw new AppError(404, 'GPU_NOT_FOUND', 'GPU not found.');
}

async function withUnitsNow(gpu: Prisma.GpuGetPayload<object>) {
  const booked = await bookedUnitsByGpu([gpu.id], toPeriod());
  return toGpu(gpu, availableUnits(gpu.totalUnits, booked.get(gpu.id) ?? 0));
}

function gpuNameTaken(err: unknown): never {
  if (isUniqueViolation(err)) throw new AppError(409, 'GPU_NAME_TAKEN', 'A GPU with this name already exists.');
  throw err;
}

/* ---------- Utilisateurs ---------- */

export async function listUsers(query: UserListQuery) {
  const where: Prisma.UserWhereInput = {
    ...(query.role && { role: query.role }),
    ...(query.blocked !== undefined && { isBlocked: query.blocked }),
    ...(query.search && {
      OR: [
        { email: { contains: query.search, mode: 'insensitive' } },
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
      ],
    }),
  };
  const rows = await prisma.user.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: { _count: { select: { rentals: true } } },
  });
  const users = rows.map(({ _count, ...user }) => ({ ...toPublicUser(user), rentalCount: _count.rentals }));
  return { users, total: users.length };
}

export async function updateUser(admin: User, id: number, input: UserUpdateInput) {
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  if (id === admin.id) {
    throw new AppError(400, 'CANNOT_MODIFY_SELF', 'You cannot change your own role or block yourself.'); // évite qu'un admin se verrouille dehors
  }

  const user = await prisma.user.update({
    where: { id },
    data: {
      ...(input.role !== undefined && { role: input.role }),
      ...(input.isBlocked !== undefined && { isBlocked: input.isBlocked }),
    },
  });
  return { user: toPublicUser(user) };
}

/* ---------- Locations ---------- */

export async function listRentals(query: AdminRentalQuery) {
  const rows = await prisma.rental.findMany({
    where: {
      ...(query.status && statusWhere(query.status)),
      ...(query.userId !== undefined && { userId: query.userId }),
      ...(query.gpuId !== undefined && { gpuId: query.gpuId }),
    },
    include: { gpu: true, user: true },
    orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
  });
  return { rentals: rows.map(toAdminRental), total: rows.length };
}

export async function cancelRental(id: number) {
  const rental = await prisma.rental.findUnique({ where: { id } });
  if (!rental) throw new AppError(404, 'RENTAL_NOT_FOUND', 'Rental not found.');
  const status = rentalStatus(rental);
  if (status !== 'UPCOMING' && status !== 'ACTIVE') {
    throw new AppError(409, 'RENTAL_NOT_CANCELLABLE', 'Only upcoming or active rentals can be cancelled.');
  }

  const updated = await prisma.rental.update({
    where: { id },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
    include: { gpu: true, user: true },
  });
  return { rental: toAdminRental(updated) };
}
