import { Request, Response } from 'express';
import * as rentalService from '../services/rental.service';

export async function listMine(req: Request, res: Response) {
  res.json(await rentalService.listMyRentals(req.user!.id, res.locals.query.status));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await rentalService.createRental(req.user!.id, req.body));
}

export async function cancel(req: Request, res: Response) {
  res.json(await rentalService.cancelMyRental(req.user!.id, res.locals.params.id));
}
