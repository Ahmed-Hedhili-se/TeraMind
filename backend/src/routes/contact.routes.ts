import { Router } from 'express';
import * as contactController from '../controllers/contact.controller';
import { validateBody } from '../middlewares/validate';
import { contactSchema } from '../schemas/contact.schema';

export const contactRouter = Router();

contactRouter.post('/', validateBody(contactSchema), contactController.create); // public
