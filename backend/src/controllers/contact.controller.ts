import { Request, Response } from 'express';
import * as contactService from '../services/contact.service';

export async function create(req: Request, res: Response) {
  res.status(201).json(await contactService.createMessage(req.body));
}
