import { Router } from 'express';
import * as recommendationController from '../controllers/recommendation.controller';
import { validateBody } from '../middlewares/validate';
import { recommendationSchema } from '../schemas/recommendation.schema';

export const recommendationRouter = Router();

recommendationRouter.post('/', validateBody(recommendationSchema), recommendationController.recommend); // public
