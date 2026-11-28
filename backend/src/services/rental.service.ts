import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { CreateRentalInput } from '../schemas/rental.schema';
import { AppError } from '../utils/AppError';
import { RentalStatusName, rentalStatus, toRental } from '../utils/serializers';
import { availableUnits, bookedUnitsByGpu, toPeriod } from './availability.service';

export function statusWhere(status: RentalStatusName, now = new Date()): Prisma.RentalWhereInput { // traduit un statut calculé en filtre SQL
  switch (status) {
    case 'CANCELLED':
      return { status: 'CANCELLED' };
    case 'UPCOMING':
      return { status: 'CONFIRMED', startDate: { gt: now } };
    case 'ACTIVE':
      return { status: 'CONFIRMED', startDate: { lte: now }, endDate: { gt: now } };
    case 'COMPLETED':
      return { status: 'CONFIRMED', endDate: { lte: now } };
  }
}

export async function listMyRentals(userId: number, status?: RentalStatusName) {
  const rows = await prisma.rental.findMany({
    where: { userId, ...(status && statusWhere(status)) },
    include: { gpu: true },
    orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
  });
  return { rentals: rows.map(toRental), total: rows.length };
}

export async function createRental(userId: number, input: CreateRentalInput) {
  const period = toPeriod(input.startDate, input.durationHours);

  const rental = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM gpus WHERE id = ${input.gpuId} FOR UPDATE`; // verrouille la ligne du GPU : deux réservations simultanées ne peuvent pas dépasser le stock
    const gpu = await tx.gpu.findUnique({ where: { id: input.gpuId } });
    if (!gpu) throw new AppError(404, 'GPU_NOT_FOUND', 'GPU not found.');
    if (!gpu.isActive) throw new AppError(409, 'GPU_INACTIVE', 'This GPU is no longer available for rental.');

    const booked = await bookedUnitsByGpu([gpu.id], period, tx);
    const free = availableUnits(gpu.totalUnits, booked.get(gpu.id) ?? 0);
    if (input.quantity > free) {
      throw new AppError(409, 'NOT_ENOUGH_UNITS', `Only ${free} unit(s) available for this period.`);
    }

    const totalPrice = gpu.pricePerHour.mul(input.quantity).mul(input.durationHours); // calcul en Decimal pour éviter les erreurs d'arrondi
    return tx.rental.create({
      data: {
        userId,
        gpuId: gpu.id,
        quantity: input.quantity,
        startDate: period.start,
        durationHours: input.durationHours,
        endDate: period.end,
        totalPrice,
      },
      include: { gpu: true },
    });
  });

  return { rental: toRental(rental) };
}

export async function cancelMyRental(userId: number, rentalId: number) {
  const rental = await prisma.rental.findUnique({ where: { id: rentalId } });
  if (!rental || rental.userId !== userId) throw new AppError(404, 'RENTAL_NOT_FOUND', 'Rental not found.'); // une location d'un autre utilisateur est « introuvable »
  if (rentalStatus(rental) !== 'UPCOMING') {
    throw new AppError(409, 'RENTAL_NOT_CANCELLABLE', 'Only upcoming rentals can be cancelled.');
  }

  const updated = await prisma.rental.update({
    where: { id: rentalId },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
    include: { gpu: true },
  });
  return { rental: toRental(updated) };
}
