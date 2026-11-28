import { Request, Response } from 'express';
import * as userService from '../services/user.service';
import { toPublicUser } from '../utils/serializers';

export function me(req: Request, res: Response) {
  res.json({ user: toPublicUser(req.user!) });
}

export async function updateMe(req: Request, res: Response) {
  res.json(await userService.updateProfile(req.user!, req.body));
}

export async function changePassword(req: Request, res: Response) {
  res.json(await userService.changePassword(req.user!, req.body));
}
