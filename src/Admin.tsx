import { useState } from 'react';
import Editor from './Editor';
import { merge, mine } from './custom';
import type { Criteria, Scenario } from './engine';

const CAT: Record<string, [string, string]> = { IMMEDIATE: ['ЧЕРВОНИЙ', 'text-red-400'], DELAYED: ['ЖОВТИЙ', 'text-amber-400'], MINOR: ['ЗЕЛЕНИЙ', 'text-emerald-400'], EXPECTANT: ['ЧОРНИЙ', 'text-gray-400'] };

export default function Admin({ all, extra, criteria, onChange }: { all: Scenario[]; extra: Scenario[]; criteria: Criteria; onChange: () => void }) {
  const [edit, setEdit] = useState<Scenario | 'new'>();
  const [q, setQ] = useState('');
  const [alg, setAlg] = useState('');
  const [cat, setCat] = useState('');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  if (edit) return <Editor key={edit === 'new' ? 'new' : edit.id} initial={edit === 'new' ? undefined : edit} no={edit === 'new' ? all.length + 1 : all.findIndex(x => x.id === edit.id) + 1} count={all.length} criteria={criteria} onChange={onChange} onClose={() => setEdit(undefined)} />;
  const own = new Set(mine().map(x => x.id));
  const rows = all.map((s, i) => ({ s, no: i + 1 })).filter(({ s }) => (!alg || s.algorithm === alg) && (!cat || s.expected === cat) && `${s.title} ${s.description} ${s.scene ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const badge = (s: Scenario) => [own.has(s.id) ? (s.id.startsWith('my-') ? 'власна' : 'змінена') : extra.some(x => x.id === s.id) ? 'власна' : '', ['DRAFT', 'DEPRECATED'].includes(s.status) ? 'прихована' : ''].filter(Boolean).join(', ');
  return <>
    <h2 className="text-xl font-bold mt-3">Панель адміністратора</h2>
    <button className="btn bg-teal-400 text-slate-900" onClick={() => setEdit('new')}>+ Нова задача</button>
    <input className="field mt-3" placeholder="Пошук за назвою чи умовами" aria-label="Пошук" value={q} onChange={e => setQ(e.target.value)} />
    <div className="grid grid-cols-2 gap-2">
      <select className="field" aria-label="Алгоритм" value={alg} onChange={e => setAlg(e.target.value)}><option value="">Усі алгоритми</option><option value="start">START</option><option value="jumpstart">JumpSTART</option></select>
      <select className="field" aria-label="Категорія" value={cat} onChange={e => setCat(e.target.value)}><option value="">Усі категорії</option>{Object.entries(CAT).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
    </div>
    <p className="mt-3 text-sm text-slate-400">Показано {rows.length} із {all.length}. Натисніть задачу, щоб змінити.</p>
    {rows.map(({ s, no }) => <button key={s.id} className="btn !justify-start gap-2 text-left" onClick={() => setEdit(s)}>
      <span className="font-extrabold">№{no}</span><span className="text-xs">{s.algorithm === 'start' ? 'START' : 'JumpSTART'}</span><span className={`text-xs font-bold ${CAT[s.expected][1]}`}>{CAT[s.expected][0]}</span><span className="flex-1">{s.title}</span>{badge(s) && <span className="text-xs text-amber-500">{badge(s)}</span>}</button>)}
    <h3 className="font-bold mt-5">Перенесення для всіх</h3>
    <textarea className="field h-28" aria-label="Мої сценарії у форматі JSON" value={text} onChange={e => setText(e.target.value)} />
    <button className="btn" onClick={() => { const t = JSON.stringify(merge(extra, mine()), null, 1); setText(t); navigator.clipboard?.writeText(t).then(() => setMsg('Скопійовано.'), () => setMsg('Скопіюйте текст вручну.')); }}>Експортувати власні та змінені задачі</button>
    <p role="status">{msg}</p>
  </>;
}
