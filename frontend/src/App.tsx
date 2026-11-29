import { FormEvent, useCallback, useEffect, useState } from 'react';

type Batch = { id: number; product_id: number; criticalDays: number; alertDays: number; description: string; barcode: string; code: string; expires_at: string; quantity: number; price: number;
  days: number; status: string; suggestedDiscount: number; suggestedPrice: number };

const BADGE: Record<string, string> = {
  SEGURO: 'bg-green-100 text-green-800', ALERTA: 'bg-yellow-100 text-yellow-800',
  CRITICO: 'bg-red-100 text-red-800', VENCIDO: 'bg-slate-800 text-white' };
const CARD: Record<string, string> = {
  SEGURO: 'border-green-500', ALERTA: 'border-yellow-400', CRITICO: 'border-red-500', VENCIDO: 'border-slate-800' };
const BAR: Record<string, string> = {
  SEGURO: 'bg-green-500', ALERTA: 'bg-yellow-400', CRITICO: 'bg-red-500', VENCIDO: 'bg-slate-800' };
const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const Input = (p: any) => <input required className="border rounded px-2 py-1 w-full bg-white" {...p} />;

export default function App() {
  const [role, setRole] = useState('GERENTE');
  const [tab, setTab] = useState('dash');
  const [discardId, setDiscardId] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [filter, setFilter] = useState('');
  const [batches, setBatches] = useState<Batch[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [edit, setEdit] = useState<Batch | null>(null);

  const call = useCallback(async (path: string, method = 'GET', body?: unknown) => {
    if (import.meta.env.MODE === 'pages') {
      const { demoCall } = await import('./browserDemo');
      return demoCall(path, method, body, role as 'OPERADOR' | 'GERENTE' | 'ADMIN');
    }
    const r = await fetch('/api' + path, { method, body: body ? JSON.stringify(body) : undefined,
      headers: { 'Content-Type': 'application/json', 'x-role': role } });
    if (!r.ok) throw new Error((await r.json()).error || 'Erro');
    return r;
  }, [role]);

  const load = useCallback(async () => {
    setBatches(await (await call('/batches')).json());
    setNotes(await (await call('/notifications')).json());
    setBalances(await (await call('/balances')).json());
  }, [call]);
  useEffect(() => { load().catch(e => setMsg('✖ ' + e.message)); }, [load]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setMsg('✔ ' + ok); await load(); return true; } catch (e: any) { setMsg('✖ ' + e.message); return false; }
  };
  const submit = (path: string, ok: string, num: string[]) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    const d: any = Object.fromEntries(new FormData(f));
    num.forEach(k => (d[k] = +d[k]));
    if (await act(() => call(path, 'POST', d), ok)) f.reset();
  };
  const exportCsv = async () => {
    const r = await call('/batches/export.csv' + (filter ? `?status=${filter}` : ''));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await r.blob()); a.download = 'validades.csv'; a.click();
  };

  const count = (s: string) => batches.filter(b => b.status === s).length;
  const rows = filter ? batches.filter(b => b.status === filter) : batches;
  const canPromo = role !== 'OPERADOR';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-slate-900 text-white px-6 py-3 flex flex-wrap items-center gap-4">
        <h1 className="flex items-center gap-2 font-bold text-lg">
          <img src={import.meta.env.BASE_URL + 'valigest-logo.png'} alt="" width="36" height="36" />
          ValiGest
        </h1>
        {[['dash', 'Painel de estoque'], ['cad', 'Cadastro de lote'], ['mov', 'Entradas / Saídas']].map(([k, l]) => (
          <button key={k} onClick={() => { setDiscardId(null); setTab(k); }} className={`px-3 py-1 rounded ${tab === k ? 'bg-white text-slate-900' : 'hover:bg-slate-700'}`}>{l}</button>
        ))}
        <label className="ml-auto text-sm flex items-center gap-2">Perfil (simulado)
          <select value={role} onChange={e => setRole(e.target.value)} className="text-slate-900 rounded px-2 py-1">
            <option>OPERADOR</option><option>GERENTE</option><option>ADMIN</option>
          </select>
        </label>
      </header>
      {import.meta.env.MODE === 'pages' && <p className="px-6 py-2 text-sm bg-white">Demonstração · Os dados ficam salvos neste navegador.</p>}

      {msg && <div onClick={() => setMsg('')} className="mx-6 mt-4 p-3 rounded bg-white border cursor-pointer text-sm">{msg}</div>}

      <main className="p-6 space-y-6">
        {tab === 'dash' && <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {['SEGURO', 'ALERTA', 'CRITICO', 'VENCIDO'].map(s => (
              <button key={s} onClick={() => setFilter(filter === s ? '' : s)}
                className={`bg-white rounded border-l-8 ${CARD[s]} p-4 text-left shadow-sm ${filter === s ? 'ring-2 ring-slate-400' : ''}`}>
                <div className="text-sm text-slate-500">{s}</div><div className="text-3xl font-bold">{count(s)}</div>
              </button>
            ))}
          </div>

          <div className="bg-white rounded shadow-sm p-4">
            <h2 className="font-semibold mb-3">Unidades em estoque por status</h2>
            {['SEGURO', 'ALERTA', 'CRITICO', 'VENCIDO'].map(s => {
              const units = batches.filter(b => b.status === s).reduce((t, b) => t + b.quantity, 0);
              const total = batches.reduce((t, b) => t + b.quantity, 0) || 1;
              return (
                <div key={s} className="flex items-center gap-3 text-sm mb-2">
                  <span className="w-20">{s}</span>
                  <div className="flex-1 bg-slate-100 rounded h-5"><div className={`h-5 rounded ${BAR[s]}`} style={{ width: `${(units / total) * 100}%` }} /></div>
                  <span className="w-28 text-right">{units} un. ({Math.round((units / total) * 100)}%)</span>
                </div>
              );
            })}
          </div>

          {notes.length > 0 && (
            <div className="bg-white rounded shadow-sm p-4">
              <h2 className="font-semibold mb-2">Alertas de validade</h2>
              <ul className="text-sm space-y-1">{notes.slice(0, 5).map(n => (
                <li key={n.id}><span className={`px-2 rounded mr-2 ${BADGE[n.level]}`}>{n.level}</span>{n.message}</li>))}</ul>
            </div>
          )}

          <div className="bg-white rounded shadow-sm overflow-x-auto">
            <div className="flex items-center justify-between p-4">
              <h2 className="font-semibold">Lotes por urgência {filter && `(filtro: ${filter})`}</h2>
              <button onClick={exportCsv} className="px-3 py-1 rounded bg-slate-900 text-white text-sm">Exportar CSV</button>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-slate-100 text-left"><tr>
                {['Produto', 'Lote', 'Validade', 'Dias', 'Saldo', 'Status', 'Preço de referência', 'Promoção sugerida', 'Ação'].map(h => <th key={h} className="p-2">{h}</th>)}
              </tr></thead>
              <tbody>{rows.map(b => (
                <tr key={b.id} className="border-t">
                  <td className="p-2">{b.description}</td><td className="p-2">{b.code}</td>
                  <td className="p-2">{new Date(b.expires_at + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                  <td className="p-2">{b.days}</td><td className="p-2">{b.quantity}</td>
                  <td className="p-2"><span className={`px-2 py-0.5 rounded ${BADGE[b.status]}`}>{b.status}</span></td>
                  <td className="p-2">{brl(b.price)}</td>
                  <td className="p-2">{b.suggestedDiscount > 0 ? `${b.suggestedDiscount}% · ${brl(b.suggestedPrice)}` : '—'}</td>
                  <td className="p-2">
                    {b.status === 'VENCIDO' && <button className="text-red-700 underline" onClick={() => { setDiscardId(b.id); setTab('mov'); }}>Registrar descarte</button>}
                    {canPromo && b.status !== 'VENCIDO' && <button className="text-blue-700 underline" onClick={() => setEdit(b)}>Ajustar faixas</button>}
                  </td>
                </tr>))}
                {rows.length === 0 && <tr><td colSpan={9} className="p-3">Nenhum lote em estoque para esta seleção.</td></tr>}
              </tbody>
            </table>
          </div>
        </>}

        {tab === 'cad' && (
          <form onSubmit={submit('/batches', 'Lote cadastrado', ['quantity', 'price'])} className="bg-white rounded shadow-sm p-6 grid md:grid-cols-2 gap-4 max-w-3xl">
            <h2 className="font-semibold md:col-span-2">Novo produto / lote</h2>
            <Input name="description" placeholder="Descrição" />
            <Input name="barcode" placeholder="Código de barras" />
            <Input name="category" placeholder="Categoria" />
            <Input name="supplier" placeholder="Fornecedor" />
            <Input name="code" placeholder="Código do lote" />
            <Input name="expiresAt" type="date" min={new Date(Date.now() + 864e5).toISOString().slice(0, 10)} />
            <Input name="quantity" type="number" min="1" placeholder="Quantidade" />
            <Input name="price" type="number" step="0.01" min="0.01" placeholder="Preço (R$)" />
            <button className="md:col-span-2 bg-slate-900 text-white rounded py-2">Cadastrar lote</button>
          </form>
        )}



        {tab === 'mov' && (
          <div className="grid md:grid-cols-2 gap-6">
            <form onSubmit={submit('/movements', 'Movimentação registrada', ['batchId', 'qty'])} className="bg-white rounded shadow-sm p-6 space-y-3">
              <h2 className="font-semibold">Registrar movimentação</h2>
              <select name="batchId" defaultValue={discardId ?? undefined} required className="border rounded px-2 py-1 w-full">
                {batches.map(b => <option key={b.id} value={b.id}>{b.description} · lote {b.code} · {b.status} · saldo {b.quantity}</option>)}
              </select>
              <select name="type" defaultValue={discardId ? "BAIXA_VENCIMENTO" : "ENTRADA"} className="border rounded px-2 py-1 w-full">
                <option value="ENTRADA">Entrada</option><option value="SAIDA">Saída do estoque</option>
                <option value="BAIXA_VENCIMENTO">Baixa por vencimento / descarte</option>
              </select>
              <Input name="qty" type="number" min="1" placeholder="Quantidade" />
              <button className="w-full bg-slate-900 text-white rounded py-2">Registrar</button>
            </form>
            <div className="bg-white rounded shadow-sm p-6">
              <h2 className="font-semibold mb-2">Saldo físico por produto</h2>
              <table className="w-full text-sm"><tbody>{balances.map(b => (
                <tr key={b.id} className="border-t"><td className="py-1">{b.description}</td><td className="text-right font-semibold">{b.saldo}</td></tr>))}</tbody></table>
            </div>
          </div>
        )}
      </main>
      {edit && <EditModal b={edit} onClose={() => setEdit(null)} onSave={(path, body, ok) => act(() => call(path, 'PATCH', body), ok)} />}
    </div>
  );
}

function EditModal({ b, onClose, onSave }: { b: Batch; onClose: () => void; onSave: (path: string, body: unknown, ok: string) => Promise<boolean> }) {
  const [crit, setCrit] = useState(b.criticalDays);
  const [alert, setAlert] = useState(b.alertDays);
  const save = (path: string, body: unknown, ok: string) => onSave(path, body, ok).then(done => done && onClose());
  const field = 'border rounded px-2 py-1 w-20 bg-white';
  const thresholds = `/products/${b.product_id}/thresholds`;
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded shadow-lg p-6 w-full max-w-md space-y-5" onClick={e => e.stopPropagation()}>
        <h2 className="font-semibold">{b.description} · lote {b.code}</h2>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Quando este produto muda de status</h3>
          <label className="text-sm flex items-center gap-2">Crítico quando faltar até
            <input type="number" min="0" value={crit} onChange={e => setCrit(+e.target.value)} className={field} /> dias</label>
          <label className="text-sm flex items-center gap-2">Alerta quando faltar até
            <input type="number" min="1" value={alert} onChange={e => setAlert(+e.target.value)} className={field} /> dias</label>
          <p className="text-xs text-slate-500">Acima do limite de Alerta o lote fica Seguro. Vale para todos os lotes deste produto. Padrão: 7 e 30 dias.</p>
          <div className="flex gap-3">
            <button className="px-3 py-1 rounded bg-slate-900 text-white text-sm" onClick={() => save(thresholds, { critical: crit, alert }, 'Faixas atualizadas')}>Salvar faixas</button>
            <button className="px-3 py-1 rounded border text-sm" onClick={() => save(thresholds, { critical: null, alert: null }, 'Faixas restauradas ao padrão')}>Restaurar padrão</button>
          </div>
        </section>

        <button onClick={onClose} className="text-sm underline">Fechar</button>
      </div>
    </div>
  );
}

