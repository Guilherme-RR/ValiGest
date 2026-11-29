import { DEFAULT_ALERT, DEFAULT_CRITICAL, DomainError, Role, classify, daysUntil, isFuture, suggestDiscount } from '../domain/rules';

export interface BatchRow {
  id: number; product_id: number; description: string; barcode: string; category: string; supplier: string;
  code: string; expires_at: string; quantity: number; price: number; promo_price: number | null;
  critical_days: number | null; alert_days: number | null;
}

/** Porta: a infraestrutura implementa este contrato. */
export interface Repo {
  upsertProduct(p: { description: string; barcode: string; category: string; supplier: string }): number;
  insertBatch(b: { productId: number; code: string; expiresAt: string; quantity: number; price: number; user: string }): number;
  getBatch(id: number): BatchRow | undefined;
  listBatches(): BatchRow[];
  applyMovement(batchId: number, delta: number, type: string, qty: number, user: string): void;
  setThresholds(productId: number, critical: number | null, alert: number | null): void;
  addNotification(batchId: number, level: string, message: string): boolean;
  balances(): unknown[];
}

export class ValiGest {
  constructor(private repo: Repo, private mail: (to: string, subject: string) => void) {}

  private view(b: BatchRow) {
    const days = daysUntil(b.expires_at);
    const criticalDays = b.critical_days ?? DEFAULT_CRITICAL;
    const alertDays = b.alert_days ?? DEFAULT_ALERT;
    const status = classify(days, criticalDays, alertDays);
    const d = suggestDiscount(status);
    return { ...b, days, status, criticalDays, alertDays, suggestedDiscount: d, suggestedPrice: +(b.price * (1 - d / 100)).toFixed(2) };
  }

  list(status?: string) {
    const all = this.repo.listBatches().map(b => this.view(b));
    return status ? all.filter(b => b.status === status.toUpperCase()) : all;
  }

  // RF01 + US01
  createBatch(i: any, user: string) {
    if (!i.description || !i.barcode || !i.code || !i.expiresAt) throw new DomainError('Preencha descrição, código de barras, lote e validade.', 400);
    if ((!Number.isSafeInteger(+i.quantity) || +i.quantity <= 0) || !(+i.price > 0)) throw new DomainError('Quantidade e preço devem ser maiores que zero.', 400);
    if (!isFuture(i.expiresAt)) throw new DomainError('A validade deve ser uma data futura.');
    const productId = this.repo.upsertProduct({ description: i.description, barcode: i.barcode, category: i.category ?? '', supplier: i.supplier ?? '' });
    const id = this.repo.insertBatch({ productId, code: i.code, expiresAt: i.expiresAt, quantity: +i.quantity, price: +i.price, user });
    this.scan();
    return this.view(this.repo.getBatch(id)!);
  }

  // RF02 + RN01
  move(batchId: number, type: string, qty: number, user: string) {
    if (!['ENTRADA', 'SAIDA', 'BAIXA_VENCIMENTO'].includes(type)) throw new DomainError('Tipo de movimentação inválido.', 400);
    const b = this.repo.getBatch(batchId);
    if (!b) throw new DomainError('Lote não encontrado.', 404);
    if ((!Number.isSafeInteger(qty) || qty <= 0)) throw new DomainError('Quantidade inválida.', 400);
    const v = this.view(b);
    if (type === 'SAIDA' && v.status === 'VENCIDO')
      throw new DomainError('RN01: lote vencido não pode ter saída regular. Use "Baixa por Vencimento / Descarte".');
    if (type === 'ENTRADA' && v.status === 'VENCIDO') throw new DomainError('Não é possível dar entrada em lote vencido.');
    if (type === 'BAIXA_VENCIMENTO' && v.status !== 'VENCIDO') throw new DomainError('Baixa por vencimento só se aplica a lotes vencidos.');
    const delta = type === 'ENTRADA' ? qty : -qty;
    if (b.quantity + delta < 0) throw new DomainError('Saldo insuficiente no lote.');
    this.repo.applyMovement(batchId, delta, type, qty, user);
    return this.view(this.repo.getBatch(batchId)!);
  }

  private mustManage(role: Role) {
    if (role !== 'GERENTE' && role !== 'ADMIN')
      throw new DomainError('RN02: apenas Gerente ou Administrador podem alterar faixas de urgência.', 403);
  }

  // Faixas de urgência por produto, em dias (null/null = padrão 7 e 30)
  setThresholds(productId: number, critical: number | null, alert: number | null, role: Role) {
    this.mustManage(role);
    if (critical !== null || alert !== null) {
      const ok = Number.isInteger(critical) && Number.isInteger(alert) && critical! >= 0 && alert! > critical! && alert! <= 365;
      if (!ok) throw new DomainError('Informe dias inteiros: Crítico a partir de 0, Alerta maior que Crítico e até 365.', 400);
    }
    this.repo.setThresholds(productId, critical, alert);
    this.scan();
    return { ok: true };
  }

  // RF04: notificação visual (tabela) + e-mail simulado, sem duplicar por lote/nível
  scan() {
    for (const b of this.list()) {
      if (b.status === 'SEGURO') continue;
      const msg = this.alertMessage(b);
      if (this.repo.addNotification(b.id, b.status, msg)) this.mail('gestores@valigest.local', `[${b.status}] ${msg}`);
    }
  }

  notifications() {
    return this.list().filter(b => b.status !== 'SEGURO').map(b => ({
      id: b.id, level: b.status, message: this.alertMessage(b),
    }));
  }

  private alertMessage(b: ReturnType<ValiGest['view']>) {
    const prazo = b.days < 0 ? `vencido há ${-b.days} dia(s)` : b.days === 0 ? 'vence hoje' : `vence em ${b.days} dia(s)`;
    return `${b.description} (lote ${b.code}): ${prazo} · ${b.quantity} un.`;
  }

  balances() { return this.repo.balances(); }
}
