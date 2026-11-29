import { ValiGest, type BatchRow, type Repo } from '../../backend/src/application/usecases';
import type { Role } from '../../backend/src/domain/rules';

type Product = Pick<BatchRow, 'description'|'barcode'|'category'|'supplier'|'critical_days'|'alert_days'> & { id: number };
type Lot = Pick<BatchRow, 'id'|'product_id'|'code'|'expires_at'|'quantity'|'price'>;
type Stock = { products: Product[]; lots: Lot[] };

function repository(stock: Stock): Repo {
  const products = stock.products;
  const lots = stock.lots;
  const row = (lot: Lot): BatchRow => ({
    ...products.find(p => p.id === lot.product_id)!, ...lot, promo_price: null,
  });
  return {
    upsertProduct(fields) {
      const existing = products.find(p => p.barcode === fields.barcode);
      if (existing) { Object.assign(existing, fields); return existing.id; }
      const id = products.length + 1;
      products.push({ ...fields, id, critical_days: null, alert_days: null });
      return id;
    },
    insertBatch(b) {
      const id = lots.length + 1;
      lots.push({ id, product_id: b.productId, code: b.code, expires_at: b.expiresAt, quantity: b.quantity, price: b.price });
      return id;
    },
    getBatch(id) { const lot = lots.find(b => b.id === id); return lot && row(lot); },
    listBatches: () => lots.filter(b => b.quantity > 0).sort((a,b) => a.expires_at.localeCompare(b.expires_at)).map(row),
    applyMovement(id, delta) { lots.find(b => b.id === id)!.quantity += delta; },
    setThresholds(id, critical, alert) {
      Object.assign(products.find(p => p.id === id)!, {critical_days: critical, alert_days: alert});
    },
    addNotification: () => false, // Alertas visuais são calculados pelo caso de uso.
    balances() {
      return products.map(p => ({ ...p, saldo: lots.filter(b => b.product_id === p.id).reduce((sum,b) => sum + b.quantity, 0) }))
        .filter(p => p.saldo > 0).sort((a,b) => a.description.localeCompare(b.description));
    },
  };
}

function initialStock(): Stock {
  const stock: Stock = {products: [], lots: []};
  const repo = repository(stock);
  const examples: [string,string,string,number,number,number][] = [
    ['Iogurte de morango','2000000000015','IOG-01',3,20,5],
    ['Iogurte de morango','2000000000015','IOG-02',20,35,5],
    ['Suco de uva','2000000000046','SUC-01',45,24,12],
    ['Pão de forma','2000000000022','PAO-01',-1,4,10],
  ];
  for (const [description,barcode,code,days,quantity,price] of examples) {
    const date = new Date(); date.setDate(date.getDate()+days);
    const expiresAt = [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
    const productId = repo.upsertProduct({description,barcode,category:'Alimentos',supplier:'Fornecedor de exemplo'});
    repo.insertBatch({productId,code,expiresAt,quantity,price,user:'demo'});
  }
  return stock;
}

export async function demoCall(path: string, method: string, body: any, role: Role) {
  const key = 'valigest-demo-v1:' + new URL('.',location.href).pathname;
  function run() {
    const raw = localStorage.getItem(key);
    const stock: Stock = raw ? JSON.parse(raw) : initialStock();
    const app = new ValiGest(repository(stock), () => {});
    const url = new URL(path, location.origin);
    const status = url.searchParams.get('status') || undefined;
    let result;
    if (method === 'GET') {
      if (!raw) localStorage.setItem(key, JSON.stringify(stock));
      switch (url.pathname) {
        case '/batches': return Response.json(app.list(status));
        case '/balances': return Response.json(app.balances());
        case '/notifications': return Response.json(app.notifications());
        case '/batches/export.csv': {
          const lines = app.list(status).map(b => [b.description,b.barcode,b.code,b.expires_at,b.days,b.status,b.quantity,b.price,b.suggestedDiscount]
            .map(v => '"' + String(v).replaceAll('"','""') + '"').join(','));
          return new Response('\uFEFF' + ['produto,codigo_barras,lote,validade,dias,status,saldo,preco,desconto_sugerido_pct', ...lines].join('\r\n'));
        }
      }
    }
    if (method === 'POST' && path === '/batches') result = app.createBatch(body,role);
    else if (method === 'POST' && path === '/movements') result = app.move(body.batchId,body.type,body.qty,role);
    else if (method === 'PATCH' && /^\/products\/\d+\/thresholds$/.test(path)) result = app.setThresholds(Number(path.split('/')[2]),body.critical,body.alert,role);
    else throw new Error('Operação desconhecida.');
    localStorage.setItem(key, JSON.stringify(stock));
    return Response.json(result);
  }
  return navigator.locks ? navigator.locks.request(key,run) : run();
}
