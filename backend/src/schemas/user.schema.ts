import { z } from 'zod';
import { emailField, nameField, passwordField } from './auth.schema';

export const updateProfileSchema = z.object({
  // PUT /users/me : mêmes règles que l'inscription, sans le mot de passe ; les 3 champs sont obligatoires
  email: emailField,
  firstName: nameField('First name'),
  lastName: nameField('Last name'),
});

export const changePasswordSchema = z.object({
  // PUT /users/me/password
  currentPassword: z.string({ error: 'Current password is required.' }).min(1, { error: 'Current password is required.' }),
  newPassword: passwordField,
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
