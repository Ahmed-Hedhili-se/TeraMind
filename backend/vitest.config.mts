import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    setupFiles: ['dotenv/config'], // charge backend/.env dans chaque fichier de test (DATABASE_URL pour Prisma…)
    fileParallelism: false,
    testTimeout: 15000,
  },
});
