import { prisma } from '../lib/prisma';
import { ContactInput, MessageListQuery } from '../schemas/contact.schema';
import { AppError } from '../utils/AppError';
import { toContactMessage } from '../utils/serializers';

export async function createMessage(input: ContactInput) { // formulaire public de la page Contact
  const message = await prisma.contactMessage.create({ data: input });
  return { success: true, id: message.id };
}

export async function listMessages(query: MessageListQuery) {
  const [rows, unread] = await Promise.all([
    prisma.contactMessage.findMany({
      where: query.isRead === undefined ? {} : { isRead: query.isRead },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    }),
    prisma.contactMessage.count({ where: { isRead: false } }), // indépendant du filtre (docs/API.md)
  ]);
  return { messages: rows.map(toContactMessage), total: rows.length, unread };
}

export async function setRead(id: number, isRead: boolean) {
  await ensureExists(id);
  const message = await prisma.contactMessage.update({ where: { id }, data: { isRead } });
  return { message: toContactMessage(message) };
}

export async function deleteMessage(id: number) {
  await ensureExists(id);
  await prisma.contactMessage.delete({ where: { id } });
}

async function ensureExists(id: number) {
  const message = await prisma.contactMessage.findUnique({ where: { id }, select: { id: true } });
  if (!message) throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found.');
}
