import { Request, Router } from 'express';
import { ValiGest } from '../application/usecases';
import { auth } from './auth';

export const buildRouter = (app: ValiGest) => {
  const r = Router();
  const h = (fn: (req: Request) => unknown) => (req: Request, res: any) => res.json(fn(req)); // erros síncronos vão ao error handler
  r.use(auth);

  r.get('/batches', h(req => app.list(req.query.status as string | undefined)));

  // US02: exportação CSV (abre direto no Excel)
  r.get('/batches/export.csv', (req, res) => {
    const rows = app.list(req.query.status as string | undefined);
    const head = 'produto,codigo_barras,lote,validade,dias,status,saldo,preco,desconto_sugerido_pct';
    const lines = rows.map(b => [b.description, b.barcode, b.code, b.expires_at, b.days, b.status, b.quantity, b.price, b.suggestedDiscount].map(v => `"${v}"`).join(','));
    res.type('text/csv').send('\uFEFF' + [head, ...lines].join('\n'));
  });

  r.post('/batches', h(req => app.createBatch(req.body, req.user.name)));
  r.post('/movements', h(req => app.move(+req.body.batchId, req.body.type, +req.body.qty, req.user.name)));
  r.patch('/products/:id/thresholds', h(req => {
    const n = (v: unknown) => (v === null || v === undefined || v === '' ? null : +(v as number));
    return app.setThresholds(+req.params.id, n(req.body.critical), n(req.body.alert), req.user.role);
  }));
  r.get('/notifications', h(() => app.notifications()));
  r.get('/balances', h(() => app.balances()));
  return r;
};
