import { NextFunction, Request, Response } from 'express';
import { Role } from '../domain/rules';

declare global { namespace Express { interface Request { user: { name: string; role: Role } } } }

// Autenticação SIMULADA: o perfil vem do header x-role (RBAC). Em produção, troque por JWT/sessão.
export const auth = (req: Request, res: Response, next: NextFunction) => {
  const role = String(req.header('x-role') || '').toUpperCase() as Role;
  if (!['OPERADOR', 'GERENTE', 'ADMIN'].includes(role)) return res.status(401).json({ error: 'Perfil de acesso não informado.' });
  req.user = { name: role.toLowerCase(), role };
  next();
};
