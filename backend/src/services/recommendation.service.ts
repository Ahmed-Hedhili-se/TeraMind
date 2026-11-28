import { Gpu } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { RecommendationInput } from '../schemas/recommendation.schema';
import { toGpuSummary, toPrice } from '../utils/serializers';

const MAX_GPUS = 8; // au-delà, on conseille un cluster sur mesure
const OVERHEAD = 1.2; // +20 % pour les activations, le cache, etc.

const TYPE_FACTOR: Record<RecommendationInput['modelType'], number> = {
  LLM: 1,
  VISION: 1.1,
  DIFFUSION: 1.3,
  AUDIO: 1,
  OTHER: 1,
};

const TYPE_LABEL: Record<RecommendationInput['modelType'], string> = {
  LLM: 'LLM',
  VISION: 'vision model',
  DIFFUSION: 'diffusion model',
  AUDIO: 'audio model',
  OTHER: 'model',
};

export function requiredVram(input: RecommendationInput): number { // estimation de la mémoire GPU nécessaire (Go)
  const bytesPerParam = input.mode === 'TRAINING' ? 16 : 2; // entraînement : poids + gradients + états de l'optimiseur
  const raw = input.parametersBillions * bytesPerParam * OVERHEAD * TYPE_FACTOR[input.modelType];
  return Math.round(raw * 10) / 10;
}

function toConfig(gpu: Gpu, requiredVramGb: number, budget: number) {
  const gpuCount = Math.max(1, Math.ceil(requiredVramGb / gpu.vramGb));
  const totalPricePerHour = toPrice(Number(gpu.pricePerHour) * gpuCount);
  return {
    gpu: toGpuSummary(gpu),
    gpuCount,
    totalVramGb: gpu.vramGb * gpuCount,
    totalPricePerHour,
    withinBudget: totalPricePerHour <= budget,
    tflops: gpu.fp16Tflops, // sert seulement au tri, retiré de la réponse
  };
}

export async function recommend(input: RecommendationInput) {
  const requiredVramGb = requiredVram(input);
  const gpus = await prisma.gpu.findMany({ where: { isActive: true } });

  const configs = gpus
    .map((gpu) => toConfig(gpu, requiredVramGb, input.budgetPerHour))
    .filter((config) => config.gpuCount <= MAX_GPUS)
    .sort((a, b) => a.totalPricePerHour - b.totalPricePerHour || a.gpuCount - b.gpuCount || b.tflops - a.tflops);

  const best = configs.find((config) => config.withinBudget) ?? configs[0] ?? null;
  const others = best ? configs.filter((config) => config !== best).slice(0, 2) : [];
  const strip = ({ tflops: _tflops, ...config }: (typeof configs)[number]) => config;

  return {
    input,
    requiredVramGb,
    recommendation: best ? strip(best) : null,
    alternatives: others.map(strip),
    explanation: explain(input, requiredVramGb, best),
  };
}

function explain(input: RecommendationInput, requiredVramGb: number, best: ReturnType<typeof toConfig> | null): string {
  const intro = `A ${input.parametersBillions}B ${TYPE_LABEL[input.modelType]} in ${input.mode.toLowerCase()} needs about ${requiredVramGb} GB of VRAM.`;
  if (!best) {
    return `${intro} No configuration of up to ${MAX_GPUS} GPUs in our catalog can hold it. Contact our team for a custom cluster.`;
  }
  const setup = `${best.gpuCount} × ${best.gpu.name} (${best.totalVramGb} GB)`;
  const price = `$${best.totalPricePerHour.toFixed(2)}/hour`;
  const budget = `$${input.budgetPerHour.toFixed(2)}/hour`;
  if (best.withinBudget) return `${intro} ${setup} covers it for ${price}, within your ${budget} budget.`;
  return `${intro} No configuration fits your ${budget} budget. The most affordable option is ${setup} at ${price}.`;
}
