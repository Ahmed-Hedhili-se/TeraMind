import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const HOPPER = ['FP64', 'FP32', 'TF32', 'BF16', 'FP16', 'FP8', 'INT8'];
const AMPERE = ['FP64', 'FP32', 'TF32', 'BF16', 'FP16', 'INT8'];
const ADA = ['FP32', 'TF32', 'BF16', 'FP16', 'FP8', 'INT8'];

const gpus = [
  {
    name: 'NVIDIA H100 80GB', manufacturer: 'NVIDIA', architecture: 'Hopper',
    vramGb: 80, fp16Tflops: 989.5, pricePerHour: 3.2, totalUnits: 8,
    description: 'Flagship data-center GPU for large-scale training and fast inference.',
    memoryBandwidthGbs: 3350, fp8Tflops: 1979, supportedPrecisions: HOPPER,
    softwareStack: 'CUDA' as const, computeCapability: '9.0', eccMemory: true, fastInterconnect: true,
  },
  {
    name: 'NVIDIA A100 80GB', manufacturer: 'NVIDIA', architecture: 'Ampere',
    vramGb: 80, fp16Tflops: 312, pricePerHour: 1.89, totalUnits: 12,
    description: 'Proven workhorse for training and fine-tuning large models.',
    memoryBandwidthGbs: 2039, fp8Tflops: null, supportedPrecisions: AMPERE,
    softwareStack: 'CUDA' as const, computeCapability: '8.0', eccMemory: true, fastInterconnect: true,
  },
  {
    name: 'NVIDIA A100 40GB', manufacturer: 'NVIDIA', architecture: 'Ampere',
    vramGb: 40, fp16Tflops: 312, pricePerHour: 1.29, totalUnits: 10,
    description: 'Balanced choice for mid-size training jobs and high-throughput inference.',
    memoryBandwidthGbs: 1555, fp8Tflops: null, supportedPrecisions: AMPERE,
    softwareStack: 'CUDA' as const, computeCapability: '8.0', eccMemory: true, fastInterconnect: false,
  },
  {
    name: 'AMD Instinct MI300X', manufacturer: 'AMD', architecture: 'CDNA 3',
    vramGb: 192, fp16Tflops: 1307.4, pricePerHour: 3.49, totalUnits: 4,
    description: 'Massive 192 GB of memory to run the largest models on a single GPU.',
    memoryBandwidthGbs: 5300, fp8Tflops: 2614.9, supportedPrecisions: HOPPER,
    softwareStack: 'ROCM' as const, computeCapability: 'gfx942', eccMemory: true, fastInterconnect: true,
  },
  {
    name: 'NVIDIA RTX 4090', manufacturer: 'NVIDIA', architecture: 'Ada Lovelace',
    vramGb: 24, fp16Tflops: 165, pricePerHour: 0.69, totalUnits: 16,
    description: 'Cost-effective GPU for inference, prototyping and small fine-tuning jobs.',
    memoryBandwidthGbs: 1008, fp8Tflops: 330, supportedPrecisions: ADA,
    softwareStack: 'CUDA' as const, computeCapability: '8.9', eccMemory: false, fastInterconnect: false,
  },
  {
    name: 'NVIDIA L4', manufacturer: 'NVIDIA', architecture: 'Ada Lovelace',
    vramGb: 24, fp16Tflops: 121, pricePerHour: 0.79, totalUnits: 6,
    description: 'Energy-efficient GPU for video, vision and lightweight inference workloads.',
    memoryBandwidthGbs: 300, fp8Tflops: 242, supportedPrecisions: ADA,
    softwareStack: 'CUDA' as const, computeCapability: '8.9', eccMemory: true, fastInterconnect: false,
  },
  {
    name: 'NVIDIA V100 32GB', manufacturer: 'NVIDIA', architecture: 'Volta',
    vramGb: 32, fp16Tflops: 125, pricePerHour: 0.89, totalUnits: 4,
    description: 'Previous-generation GPU, retired from the catalog.',
    isActive: false,
    memoryBandwidthGbs: 900, fp8Tflops: null, supportedPrecisions: ['FP64', 'FP32', 'FP16', 'INT8'],
    softwareStack: 'CUDA' as const, computeCapability: '7.0', eccMemory: true, fastInterconnect: true,
  },
];

async function main() {
  for (const gpu of gpus) {
    await prisma.gpu.upsert({
      where: { name: gpu.name },
      update: gpu,
      create: gpu,
    });
  }
  console.log(`Seeded ${gpus.length} GPUs.`);

  const admins = await seedAdmins();
  const users = await seedCustomers();
  await seedRentals(users);
  await seedMessages();
  console.log(`Admins: ${admins.join(', ') || 'none'}`);
}

/* ---------- Données de démonstration ---------- */

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DEMO_DOMAIN = '@example.com'; // domaine réservé : aucune vraie adresse

function random(seed: number) { // générateur pseudo-aléatoire (mulberry32) : mêmes données à chaque seed
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = random(20261128);
const pick = <T>(items: T[]) => items[Math.floor(rand() * items.length)];
const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const toHour = (time: number) => Math.floor(time / HOUR_MS) * HOUR_MS; // dates alignées sur l'heure
const demoEmail = (firstName: string, lastName: string) =>
  `${firstName}.${lastName}`.toLowerCase().replace(/\s+/g, '') + DEMO_DOMAIN;

async function seedAdmins() {
  const accounts = [
    { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, firstName: 'Adem', lastName: 'YOUSSFI' },
    { email: process.env.ADMIN2_EMAIL, password: process.env.ADMIN2_PASSWORD, firstName: 'Ahmed', lastName: 'HEDHILI' },
  ];
  const ready: string[] = [];
  for (const { email: rawEmail, password, firstName, lastName } of accounts) {
    if (!rawEmail || !password) {
      console.warn(`Admin ${firstName}: email or password missing in .env, account not created.`);
      continue;
    }
    const email = rawEmail.toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.upsert({
      where: { email },
      update: { passwordHash, firstName, lastName, role: 'ADMIN', isBlocked: false },
      create: { email, passwordHash, firstName, lastName, role: 'ADMIN', createdAt: new Date(Date.now() - 200 * DAY_MS) },
    });
    ready.push(email);
  }
  return ready;
}

const CUSTOMERS: [string, string][] = [
  ['Sarah', 'Martin'], ['Lucas', 'Bernard'], ['Emma', 'Dubois'], ['Yassine', 'Ben Salah'], ['Olivia', 'Carter'],
  ['Noah', 'Fischer'], ['Lina', 'Trabelsi'], ['Ethan', 'Walker'], ['Chloe', 'Moreau'], ['Omar', 'Haddad'],
  ['Mia', 'Rossi'], ['Leo', 'Schneider'], ['Ines', 'Gharbi'], ['James', 'Thompson'], ['Sofia', 'Garcia'],
  ['Adam', 'Lefebvre'], ['Nour', 'Mansour'], ['Daniel', 'Kim'], ['Clara', 'Weber'], ['Mehdi', 'Jaziri'],
  ['Hannah', 'Novak'], ['Hugo', 'Laurent'], ['Amira', 'Bouazizi'], ['Ryan', 'Patel'], ['Julia', 'Kowalski'],
  ['Samuel', 'Okafor'], ['Eva', 'Lindqvist'], ['Karim', 'Mejri'], ['Grace', 'Nguyen'], ['Thomas', 'Muller'],
];
const BLOCKED = new Set([11, 23]); // deux comptes bloqués pour la démo de l'administration

async function seedCustomers() {
  const passwordHash = await bcrypt.hash(process.env.DEMO_USER_PASSWORD || 'DemoUser2026!', 10);
  const now = Date.now();
  const users = [];
  for (const [index, [firstName, lastName]] of CUSTOMERS.entries()) {
    const email = demoEmail(firstName, lastName);
    const createdAt = new Date(toHour(now - (185 - index * 6) * DAY_MS)); // inscriptions étalées sur ~6 mois
    users.push(
      await prisma.user.upsert({
        where: { email },
        update: {},
        create: { email, passwordHash, firstName, lastName, isBlocked: BLOCKED.has(index), createdAt },
      }),
    );
  }
  console.log(`Seeded ${users.length} customer accounts (password: DEMO_USER_PASSWORD).`);
  return users;
}

async function seedRentals(users: { id: number; createdAt: Date }[]) {
  const existing = await prisma.rental.count({ where: { user: { email: { endsWith: DEMO_DOMAIN } } } });
  if (existing > 0) {
    console.log(`Rentals already seeded (${existing}), skipped.`);
    return;
  }

  const gpus = await prisma.gpu.findMany({ orderBy: { id: 'asc' } });
  const activeGpus = gpus.filter((gpu) => gpu.isActive);
  const bookings = new Map<number, { start: number; end: number; quantity: number }[]>(); // réservations déjà placées par GPU
  const now = Date.now();
  const durations = [4, 8, 12, 24, 24, 48, 72, 168];
  const rows = [];

  const fits = (gpuId: number, total: number, start: number, end: number, quantity: number) => {
    const used = (bookings.get(gpuId) ?? [])
      .filter((b) => b.start < end && b.end > start)
      .reduce((sum, b) => sum + b.quantity, 0);
    return used + quantity <= total; // ne dépasse jamais le stock du GPU
  };

  for (const user of users) {
    const count = between(2, 8);
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const from = Math.max(user.createdAt.getTime(), now - 180 * DAY_MS);
        const start = toHour(from + rand() * (now + 25 * DAY_MS - from)); // du passé jusqu'à ~3 semaines dans le futur
        const gpu = pick(start > now ? activeGpus : gpus); // le V100 désactivé n'apparaît que dans l'historique
        const durationHours = pick(durations);
        const end = start + durationHours * HOUR_MS;
        const quantity = pick([1, 1, 1, 2, 2, 4]);
        if (!fits(gpu.id, gpu.totalUnits, start, end, quantity)) continue;

        const createdAt = Math.min(now, Math.max(user.createdAt.getTime(), start - between(1, 10) * DAY_MS));
        const cancelled = rand() < 0.08;
        if (!cancelled) bookings.set(gpu.id, [...(bookings.get(gpu.id) ?? []), { start, end, quantity }]);
        rows.push({
          userId: user.id,
          gpuId: gpu.id,
          quantity,
          startDate: new Date(start),
          durationHours,
          endDate: new Date(end),
          totalPrice: gpu.pricePerHour.mul(quantity).mul(durationHours),
          status: cancelled ? ('CANCELLED' as const) : ('CONFIRMED' as const),
          cancelledAt: cancelled ? new Date(Math.min(now, createdAt + between(1, 48) * HOUR_MS)) : null,
          createdAt: new Date(createdAt),
        });
        break;
      }
    }
  }
  await prisma.rental.createMany({ data: rows });
  console.log(`Seeded ${rows.length} rentals over the last 6 months.`);
}

const MESSAGES = [
  ['Volume pricing', 'Hello, do you offer discounts for 30-day rentals of 8 H100 GPUs? We are planning a large training run.'],
  ['Invoice for October', 'Could you send me the invoice for my October rentals with our company VAT number on it?'],
  ['Multi-node training', 'Is it possible to connect several GPU nodes together for distributed training with NCCL?'],
  ['Academic program', 'We are a university research lab. Do you have special pricing for academic projects?'],
  ['Data security', 'Where are your data centers located, and how is our data deleted after the rental ends?'],
  ['MI300X availability', 'When will more MI300X units be available? The catalog shows none free next week.'],
  ['Custom cluster', 'We need a cluster of 32 GPUs for three months. Can your team prepare a custom offer?'],
  ['Extend a rental', 'Can I extend my current rental by 48 hours without creating a new booking?'],
  ['Payment methods', 'Do you accept bank transfers, or only card payments? Our finance team prefers transfers.'],
  ['Partnership', 'We build MLOps tooling and would like to discuss an integration partnership with TeraMind.'],
  ['Docker images', 'Are your machines delivered with CUDA and PyTorch preinstalled, or can we use our own images?'],
  ['Account question', 'I changed my email address recently. Will my rental history stay linked to my account?'],
];

async function seedMessages() {
  if ((await prisma.contactMessage.count()) > 0) {
    console.log('Contact messages already seeded, skipped.');
    return;
  }
  const now = Date.now();
  await prisma.contactMessage.createMany({
    data: MESSAGES.map(([subject, message], index) => {
      const [firstName, lastName] = CUSTOMERS[(index * 7) % CUSTOMERS.length];
      return {
        name: `${firstName} ${lastName}`,
        email: demoEmail(firstName, lastName),
        subject,
        message,
        isRead: index >= 4, // les 4 plus récents restent non lus
        createdAt: new Date(toHour(now - (index * 9 + between(0, 5)) * DAY_MS - between(1, 20) * HOUR_MS)),
      };
    }),
  });
  console.log(`Seeded ${MESSAGES.length} contact messages.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
