import { Router } from 'express';
import { adminRouter } from './admin.routes';
import { agentRouter } from './agent.routes';
import { authRouter } from './auth.routes';
import { contactRouter } from './contact.routes';
import { gpuRouter } from './gpu.routes';
import { recommendationRouter } from './recommendation.routes';
import { rentalRouter } from './rental.routes';
import { userRouter } from './user.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/gpus', gpuRouter);
apiRouter.use('/recommendations', recommendationRouter);
apiRouter.use('/contact', contactRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/rentals', rentalRouter);
apiRouter.use('/agent', agentRouter);
apiRouter.use('/admin', adminRouter);
