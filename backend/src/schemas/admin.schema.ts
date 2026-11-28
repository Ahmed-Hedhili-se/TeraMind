import { z } from 'zod';

const textField = (label: string, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, { error: `${label} is required.` })
    .max(max, { error: `${label} must be at most ${max} characters.` });

const gpuFields = {
  // champs communs à POST et PUT /admin/gpus (docs/API.md, section 9)
  name: textField('Name', 100),
  manufacturer: textField('Manufacturer', 50),
  architecture: textField('Architecture', 50),
  vramGb: z
    .number({ error: 'VRAM must be a number.' })
    .int({ error: 'VRAM must be a whole number.' })
    .min(1, { error: 'VRAM must be at least 1 GB.' })
    .max(1024, { error: 'VRAM must be at most 1024 GB.' }),
  fp16Tflops: z.number({ error: 'TFLOPS must be a number.' }).positive({ error: 'TFLOPS must be greater than 0.' }),
  pricePerHour: z.number({ error: 'Price must be a number.' }).positive({ error: 'Price must be greater than 0.' }),
  totalUnits: z
    .number({ error: 'Units must be a number.' })
    .int({ error: 'Units must be a whole number.' })
    .min(0, { error: 'Units cannot be negative.' })
    .max(1000, { error: 'Units must be at most 1000.' }),
  description: textField('Description', 1000),
};

export const createGpuSchema = z.object({
  ...gpuFields,
  isActive: z.boolean({ error: 'isActive must be true or false.' }).default(true), // optionnel à la création
});

export const updateGpuSchema = z.object({
  ...gpuFields,
  isActive: z.boolean({ error: 'isActive must be true or false.' }), // obligatoire en modification
});

export const userListQuerySchema = z.object({
  // GET /admin/users?search=…&role=…&blocked=…
  search: z.string().trim().max(100, { error: 'Search must be at most 100 characters.' }).optional(),
  role: z.enum(['USER', 'ADMIN'], { error: 'Role must be USER or ADMIN.' }).optional(),
  blocked: z
    .enum(['true', 'false'], { error: 'Blocked must be true or false.' })
    .transform((value) => value === 'true')
    .optional(),
});

export const userUpdateSchema = z
  .object({
    // PATCH /admin/users/:id : au moins un des deux champs
    role: z.enum(['USER', 'ADMIN'], { error: 'Role must be USER or ADMIN.' }).optional(),
    isBlocked: z.boolean({ error: 'isBlocked must be true or false.' }).optional(),
  })
  .refine((body) => body.role !== undefined || body.isBlocked !== undefined, {
    error: 'Provide a role or a blocked status.',
    path: ['role'],
  });

export type GpuInput = z.infer<typeof updateGpuSchema>;
export type CreateGpuInput = z.infer<typeof createGpuSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
