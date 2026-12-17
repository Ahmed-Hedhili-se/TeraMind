import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('24h'),
  CORS_ORIGIN: z.string().default('http://localhost:4200'),
  ADMIN_EMAIL: z.email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  ADMIN2_EMAIL: z.email().optional(), // second administrateur créé par le seed
  ADMIN2_PASSWORD: z.string().min(8).optional(),
  DEMO_USER_PASSWORD: z.string().min(8).default('DemoUser2026!'), // mot de passe commun des clients fictifs du seed
  GITHUB_TOKEN: z.string().default(''),
  LLM_PROVIDER: z.enum(['auto', 'github', 'demo']).default('auto'), // auto = vraie IA si LLM_API_KEY est remplie, sinon démo · github = toujours l'API · demo = toujours les règles, sans IA
  LLM_MODEL: z.string().min(1).default('gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite'), // séparés par des virgules : le 1er est utilisé, les autres en secours
  LLM_BASE_URL: z.url().default('https://generativelanguage.googleapis.com/v1beta/openai'),
  LLM_API_KEY: z.string().default(''),
  AGENT_DAILY_LIMIT: z.coerce.number().int().positive().default(30),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
