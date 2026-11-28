import { Router } from 'express';
import * as adminController from '../controllers/admin.controller';
import { auth, requireRole } from '../middlewares/auth';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate';
import { createGpuSchema, updateGpuSchema, userListQuerySchema, userUpdateSchema } from '../schemas/admin.schema';
import { messageListQuerySchema, messageUpdateSchema } from '../schemas/contact.schema';
import { idParamSchema } from '../schemas/gpu.schema';
import { adminRentalQuerySchema } from '../schemas/rental.schema';

export const adminRouter = Router();

adminRouter.use(auth, requireRole('ADMIN'));

const withId = validateParams(idParamSchema); // vérifie que :id est un entier positif

adminRouter.get('/stats', adminController.stats);

adminRouter.get('/gpus', adminController.listGpus);
adminRouter.post('/gpus', validateBody(createGpuSchema), adminController.createGpu);
adminRouter.put('/gpus/:id', withId, validateBody(updateGpuSchema), adminController.updateGpu);
adminRouter.delete('/gpus/:id', withId, adminController.deactivateGpu);

adminRouter.get('/users', validateQuery(userListQuerySchema), adminController.listUsers);
adminRouter.patch('/users/:id', withId, validateBody(userUpdateSchema), adminController.updateUser);

adminRouter.get('/rentals', validateQuery(adminRentalQuerySchema), adminController.listRentals);
adminRouter.patch('/rentals/:id/cancel', withId, adminController.cancelRental);

adminRouter.get('/messages', validateQuery(messageListQuerySchema), adminController.listMessages);
adminRouter.patch('/messages/:id', withId, validateBody(messageUpdateSchema), adminController.updateMessage);
adminRouter.delete('/messages/:id', withId, adminController.deleteMessage);
