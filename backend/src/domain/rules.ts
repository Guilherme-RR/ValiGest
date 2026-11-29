export type Role = 'OPERADOR' | 'GERENTE' | 'ADMIN';
export type Status = 'VENCIDO' | 'CRITICO' | 'ALERTA' | 'SEGURO';

export class DomainError extends Error {
  constructor(message: string, public status = 422) { super(message); }
}

/** Dias inteiros até a validade (negativo = vencido). */
export const daysUntil = (iso: string, now = new Date()): number => {
  const d = new Date(iso + 'T00:00:00');
  const t = new Date(now); t.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - t.getTime()) / 86_400_000);
};

// RF03: Crítico <= 7 dias | Alerta <= 30 dias | Seguro > 30 dias
export const DEFAULT_CRITICAL = 7;
export const DEFAULT_ALERT = 30;
export const classify = (days: number, critical = DEFAULT_CRITICAL, alert = DEFAULT_ALERT): Status =>
  days < 0 ? 'VENCIDO' : days <= critical ? 'CRITICO' : days <= alert ? 'ALERTA' : 'SEGURO';

// RF05: desconto sugerido (%)
export const suggestDiscount = (status: Status): number =>
  status === 'CRITICO' ? 30 : status === 'ALERTA' ? 15 : 0;

export const isFuture = (iso: string): boolean => daysUntil(iso) > 0;
