import { Request, Response } from 'express';
import * as adminService from '../services/admin.service';
import * as contactService from '../services/contact.service';

export async function stats(_req: Request, res: Response) {
  res.json(await adminService.getStats());
}

export async function listGpus(_req: Request, res: Response) {
  res.json(await adminService.listGpus());
}

export async function createGpu(req: Request, res: Response) {
  res.status(201).json(await adminService.createGpu(req.body));
}

export async function updateGpu(req: Request, res: Response) {
  res.json(await adminService.updateGpu(res.locals.params.id, req.body));
}

export async function deactivateGpu(_req: Request, res: Response) {
  res.json(await adminService.deactivateGpu(res.locals.params.id));
}

export async function listUsers(_req: Request, res: Response) {
  res.json(await adminService.listUsers(res.locals.query));
}

export async function updateUser(req: Request, res: Response) {
  res.json(await adminService.updateUser(req.user!, res.locals.params.id, req.body));
}

export async function listRentals(_req: Request, res: Response) {
  res.json(await adminService.listRentals(res.locals.query));
}

export async function cancelRental(_req: Request, res: Response) {
  res.json(await adminService.cancelRental(res.locals.params.id));
}

export async function listMessages(_req: Request, res: Response) {
  res.json(await contactService.listMessages(res.locals.query));
}

export async function updateMessage(req: Request, res: Response) {
  res.json(await contactService.setRead(res.locals.params.id, req.body.isRead));
}

export async function deleteMessage(_req: Request, res: Response) {
  await contactService.deleteMessage(res.locals.params.id);
  res.status(204).end();
}
