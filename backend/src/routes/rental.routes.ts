import { Router } from 'express';
import * as rentalController from '../controllers/rental.controller';
import { auth } from '../middlewares/auth';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate';
import { idParamSchema } from '../schemas/gpu.schema';
import { createRentalSchema, rentalListQuerySchema } from '../schemas/rental.schema';

export const rentalRouter = Router();

rentalRouter.use(auth); // toutes les routes /rentals exigent d'être connecté

rentalRouter.get('/me', validateQuery(rentalListQuerySchema), rentalController.listMine);
rentalRouter.post('/', validateBody(createRentalSchema), rentalController.create);
rentalRouter.patch('/:id/cancel', validateParams(idParamSchema), rentalController.cancel);
