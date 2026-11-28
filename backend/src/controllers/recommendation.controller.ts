import { Request, Response } from 'express';
import * as recommendationService from '../services/recommendation.service';

export async function recommend(req: Request, res: Response) {
  res.json(await recommendationService.recommend(req.body));
}
