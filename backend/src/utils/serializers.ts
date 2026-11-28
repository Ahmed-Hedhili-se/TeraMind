import { AgentConversation, AgentMessage, ContactMessage, Gpu, Prisma, Rental, User } from '@prisma/client';

export function toConversation(conversation: AgentConversation & { _count: { messages: number } }) {
  return {
    id: conversation.id,
    title: conversation.title,
    repoUrl: conversation.repoUrl,
    messageCount: conversation._count.messages,
    createdAt: conversation.createdAt.toISOString(),
    updatedAt: conversation.updatedAt.toISOString(),
  };
}

export function toAgentMessage(message: AgentMessage) {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    steps: message.steps,
    cards: message.cards,
    createdAt: message.createdAt.toISOString(),
  };
}

export function toPrice(value: Prisma.Decimal | number): number {
  return Math.round(Number(value) * 100) / 100;
}

export function toGpu(gpu: Gpu, availableUnits: number) {
  return {
    id: gpu.id,
    name: gpu.name,
    manufacturer: gpu.manufacturer,
    architecture: gpu.architecture,
    vramGb: gpu.vramGb,
    fp16Tflops: gpu.fp16Tflops,
    pricePerHour: toPrice(gpu.pricePerHour),
    totalUnits: gpu.totalUnits,
    availableUnits,
    description: gpu.description,
    isActive: gpu.isActive,
    createdAt: gpu.createdAt.toISOString(),
    updatedAt: gpu.updatedAt.toISOString(),
  };
}

export function toGpuSummary(gpu: Gpu) {
  return {
    id: gpu.id,
    name: gpu.name,
    manufacturer: gpu.manufacturer,
    vramGb: gpu.vramGb,
    pricePerHour: toPrice(gpu.pricePerHour),
  };
}

export function toPublicUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    isBlocked: user.isBlocked,
    createdAt: user.createdAt.toISOString(),
  };
}

export type RentalStatusName = 'UPCOMING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export function rentalStatus(rental: Rental, now = new Date()): RentalStatusName { // statut calculé à partir des dates (docs/API.md, objet Rental)
  if (rental.status === 'CANCELLED') return 'CANCELLED';
  if (now < rental.startDate) return 'UPCOMING';
  if (now < rental.endDate) return 'ACTIVE';
  return 'COMPLETED';
}

export function toRental(rental: Rental & { gpu: Gpu }) { // objet « Rental » de docs/API.md
  return {
    id: rental.id,
    quantity: rental.quantity,
    startDate: rental.startDate.toISOString(),
    durationHours: rental.durationHours,
    endDate: rental.endDate.toISOString(),
    totalPrice: toPrice(rental.totalPrice),
    status: rentalStatus(rental),
    cancelledAt: rental.cancelledAt ? rental.cancelledAt.toISOString() : null,
    createdAt: rental.createdAt.toISOString(),
    gpu: toGpuSummary(rental.gpu),
  };
}

export function toAdminRental(rental: Rental & { gpu: Gpu; user: User }) { // « Rental » + l'utilisateur (vue administrateur)
  return {
    ...toRental(rental),
    user: { id: rental.user.id, email: rental.user.email, firstName: rental.user.firstName, lastName: rental.user.lastName },
  };
}

export function toContactMessage(message: ContactMessage) { // objet « ContactMessage » de docs/API.md
  return {
    id: message.id,
    name: message.name,
    email: message.email,
    subject: message.subject,
    message: message.message,
    isRead: message.isRead,
    createdAt: message.createdAt.toISOString(),
  };
}
