import { z } from 'zod';
import { durationHoursField, isoDateField } from './gpu.schema';

export const rentalStatusField = z.enum(['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'], {
  error: 'Status must be UPCOMING, ACTIVE, COMPLETED or CANCELLED.',
});

const positiveIntId = (label: string) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int({ error: `${label} must be a whole number.` })
    .positive({ error: `${label} must be positive.` });

export const rentalListQuerySchema = z.object({
  // GET /rentals/me?status=…
  status: rentalStatusField.optional(),
});

export const createRentalSchema = z.object({
  // POST /rentals : le prix et la date de fin sont calculés par le serveur
  gpuId: positiveIntId('GPU id'),
  quantity: z
    .number({ error: 'Quantity must be a number.' })
    .int({ error: 'Quantity must be a whole number.' })
    .min(1, { error: 'Quantity must be at least 1.' })
    .max(1000, { error: 'Quantity must be at most 1000.' }),
  startDate: isoDateField.refine((date) => date.getTime() > Date.now(), { error: 'Start date must be in the future.' }),
  durationHours: durationHoursField,
});

export const adminRentalQuerySchema = z.object({
  // GET /admin/rentals?status=…&userId=…&gpuId=…
  status: rentalStatusField.optional(),
  userId: positiveIntId('User id').optional(),
  gpuId: positiveIntId('GPU id').optional(),
});

export type RentalListQuery = z.infer<typeof rentalListQuerySchema>;
export type CreateRentalInput = z.infer<typeof createRentalSchema>;
export type AdminRentalQuery = z.infer<typeof adminRentalQuerySchema>;
