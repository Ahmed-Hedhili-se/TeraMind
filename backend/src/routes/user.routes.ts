import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { auth } from '../middlewares/auth';
import { validateBody } from '../middlewares/validate';
import { changePasswordSchema, updateProfileSchema } from '../schemas/user.schema';

export const userRouter = Router();

userRouter.use(auth); // toutes les routes /users exigent d'être connecté

userRouter.get('/me', userController.me);
userRouter.put('/me', validateBody(updateProfileSchema), userController.updateMe);
userRouter.put('/me/password', validateBody(changePasswordSchema), userController.changePassword);
