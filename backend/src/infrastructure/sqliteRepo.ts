import Database from 'better-sqlite3';
import { BatchRow, Repo } from '../application/usecases';

const db = new Database(process.env.DB_FILE || 'valigest.db');
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, description TEXT NOT NULL, barcode TEXT UNIQUE NOT NULL, category TEXT, supplier TEXT);
CREATE TABLE IF NOT EXISTS batches(id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), code TEXT NOT NULL,
  expires_at TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity >= 0), price REAL NOT NULL, promo_price REAL);
CREATE INDEX IF NOT EXISTS idx_batches_expires ON batches(expires_at);
CREATE INDEX IF NOT EXISTS idx_batches_product ON batches(product_id);
CREATE TABLE IF NOT EXISTS movements(id INTEGER PRIMARY KEY, batch_id INTEGER, type TEXT, qty INTEGER, user TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY, batch_id INTEGER, level TEXT, message TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(batch_id, level));
`);

// Migração automática: faixas de urgência por produto
const cols = (db.prepare('PRAGMA table_info(products)').all() as { name: string }[]).map(c => c.name);
if (!cols.includes('critical_days')) db.exec('ALTER TABLE products ADD COLUMN critical_days INTEGER; ALTER TABLE products ADD COLUMN alert_days INTEGER;');

const SEL = `SELECT b.*, p.description, p.barcode, p.category, p.supplier, p.critical_days, p.alert_days FROM batches b JOIN products p ON p.id = b.product_id`;
const logMove = db.prepare('INSERT INTO movements(batch_id,type,qty,user) VALUES(?,?,?,?)');

export const sqliteRepo: Repo & { isEmpty(): boolean } = {
  isEmpty: () => !db.prepare("SELECT 1 FROM products LIMIT 1").get(),
  upsertProduct: p => {
    db.prepare(`INSERT INTO products(description,barcode,category,supplier) VALUES(@description,@barcode,@category,@supplier)
      ON CONFLICT(barcode) DO UPDATE SET description=excluded.description, category=excluded.category, supplier=excluded.supplier`).run(p);
    return (db.prepare('SELECT id FROM products WHERE barcode=?').get(p.barcode) as { id: number }).id;
  },
  insertBatch: b => db.transaction(() => {
    const id = Number(db.prepare('INSERT INTO batches(product_id,code,expires_at,quantity,price) VALUES(?,?,?,?,?)')
      .run(b.productId, b.code, b.expiresAt, b.quantity, b.price).lastInsertRowid);
    logMove.run(id, 'ENTRADA', b.quantity, b.user);
    return id;
  })(),
  getBatch: id => db.prepare(SEL + ' WHERE b.id=?').get(id) as BatchRow | undefined,
  listBatches: () => db.prepare(SEL + ' WHERE b.quantity > 0 ORDER BY b.expires_at').all() as BatchRow[],
  applyMovement: (batchId, delta, type, qty, user) => db.transaction(() => {
    db.prepare('UPDATE batches SET quantity = quantity + ? WHERE id=?').run(delta, batchId);
    logMove.run(batchId, type, qty, user);
  })(),
  setThresholds: (productId, critical, alert) => { db.prepare('UPDATE products SET critical_days=?, alert_days=? WHERE id=?').run(critical, alert, productId); },
  addNotification: (id, level, msg) =>
    db.prepare('INSERT OR IGNORE INTO notifications(batch_id,level,message) VALUES(?,?,?)').run(id, level, msg).changes > 0,
  balances: () => db.prepare(`SELECT p.id, p.description, p.barcode, COALESCE(SUM(b.quantity),0) AS saldo
    FROM products p JOIN batches b ON b.product_id=p.id WHERE b.quantity > 0 GROUP BY p.id ORDER BY p.description`).all(),
};
