import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { ValiGest } from './application/usecases';
import { DomainError } from './domain/rules';
import { fakeMail } from './infrastructure/mailer';
import { sqliteRepo as repo } from './infrastructure/sqliteRepo';
import { buildRouter } from './presentation/routes';

const app = new ValiGest(repo, fakeMail); // composição / injeção de dependências

// Seed de demonstração (só se o banco estiver vazio)
if (repo.isEmpty()) {
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const seed: [string, string, string, string, string, string, number, number][] = [
    ['Iogurte Natural 170g', '7890000000011', 'Laticínios', 'Laticínios Vale', 'L001', day(2), 40, 3.5],
    ['Queijo Mussarela 500g', '7890000000028', 'Frios', 'Frios Sul', 'L014', day(20), 25, 22],
    ['Suco de Uva 1L', '7890000000035', 'Bebidas', 'Sucos Brasil', 'L120', day(120), 80, 8.9],
    ['Pão de Forma 500g', '7890000000042', 'Padaria', 'Padaria Central', 'L009', day(-1), 12, 7.5],
  ];
  for (const [description, barcode, category, supplier, code, expiresAt, quantity, price] of seed) {
    const productId = repo.upsertProduct({ description, barcode, category, supplier });
    repo.insertBatch({ productId, code, expiresAt, quantity, price, user: 'seed' });
  }
}

const server = express();
server.use(cors(), express.json());
server.use('/api', buildRouter(app));
server.use((e: any, _req: Request, res: Response, _next: NextFunction) =>
  res.status(e instanceof DomainError ? e.status : 500).json({ error: e.message }));

app.scan();
setInterval(() => app.scan(), 60 * 60 * 1000); // reavalia vencimentos a cada hora
server.listen(3333, () => console.log('ValiGest API em http://localhost:3333'));
