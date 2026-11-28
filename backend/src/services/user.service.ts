import bcrypt from 'bcrypt';
import { User } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ChangePasswordInput, UpdateProfileInput } from '../schemas/user.schema';
import { AppError } from '../utils/AppError';
import { isUniqueViolation } from '../utils/prismaErrors';
import { toPublicUser } from '../utils/serializers';

const BCRYPT_ROUNDS = 10; // même coût que auth.service.ts

export async function updateProfile(user: User, input: UpdateProfileInput) {
  if (input.email !== user.email) {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw new AppError(409, 'EMAIL_TAKEN', 'This email is already in use.');
  }

  const updated = await prisma.user
    .update({
      where: { id: user.id },
      data: { email: input.email, firstName: input.firstName, lastName: input.lastName },
    })
    .catch((err: unknown) => {
      if (isUniqueViolation(err)) throw new AppError(409, 'EMAIL_TAKEN', 'This email is already in use.'); // cas rare : email pris entre la vérification et l'écriture
      throw err;
    });

  return { user: toPublicUser(updated) };
}

export async function changePassword(user: User, input: ChangePasswordInput) {
  const ok = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!ok) throw new AppError(400, 'WRONG_PASSWORD', 'Current password is incorrect.');

  const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
  return { success: true };
}
