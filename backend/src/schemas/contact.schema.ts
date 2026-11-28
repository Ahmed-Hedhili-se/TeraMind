import { z } from 'zod';
import { emailField } from './auth.schema';

const textField = (label: string, min: number, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, { error: min > 1 ? `${label} must be at least ${min} characters.` : `${label} is required.` })
    .max(max, { error: `${label} must be at most ${max} characters.` });

export const contactSchema = z.object({
  // POST /contact
  name: textField('Name', 1, 100),
  email: emailField,
  subject: textField('Subject', 1, 150),
  message: textField('Message', 10, 2000),
});

export const messageListQuerySchema = z.object({
  // GET /admin/messages?isRead=true|false
  isRead: z
    .enum(['true', 'false'], { error: 'isRead must be true or false.' })
    .transform((value) => value === 'true')
    .optional(),
});

export const messageUpdateSchema = z.object({
  // PATCH /admin/messages/:id
  isRead: z.boolean({ error: 'isRead must be true or false.' }),
});

export type ContactInput = z.infer<typeof contactSchema>;
export type MessageListQuery = z.infer<typeof messageListQuerySchema>;
