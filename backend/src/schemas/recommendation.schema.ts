import { z } from 'zod';

export const recommendationSchema = z.object({
  // POST /recommendations (formulaire de secours de la page Recommendation)
  modelType: z.enum(['LLM', 'VISION', 'DIFFUSION', 'AUDIO', 'OTHER'], {
    error: 'Model type must be LLM, VISION, DIFFUSION, AUDIO or OTHER.',
  }),
  parametersBillions: z
    .number({ error: 'Number of parameters must be a number.' })
    .min(0.01, { error: 'Number of parameters must be at least 0.01 billion.' })
    .max(2000, { error: 'Number of parameters must be at most 2000 billion.' }),
  mode: z.enum(['TRAINING', 'INFERENCE'], { error: 'Mode must be TRAINING or INFERENCE.' }),
  budgetPerHour: z
    .number({ error: 'Budget must be a number.' })
    .positive({ error: 'Budget must be greater than 0.' }),
});

export type RecommendationInput = z.infer<typeof recommendationSchema>;
