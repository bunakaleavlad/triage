import { useState, type ReactNode } from 'react';
import { path, type Criteria, type Patient, type Scenario } from './engine';
import { ACTIONS, byAlgorithm, required, type Action } from './actions';
import { merge, mine, store } from './custom';

const blank = (): Scenario => ({ id: `my-${Date.now()}`, age: 30, title: '', description: '', scene: '', expected: 'MINOR', status: 'DEMO', algorithm: 'start', patient: { walk: false, br: 'yes', rr: 20, pulse: true, crt: 1, cmd: true, avpu: 'A', bleed: false } });
const RESULT = { IMMEDIATE: ['ЧЕРВОНИЙ', 'bg-red-500'], DELAYED: ['ЖОВТИЙ', 'bg-amber-500'], MINOR: ['ЗЕЛЕНИЙ', 'bg-emerald-500'], EXPECTANT: ['ЧОРНИЙ', 'bg-gray-500'] };
const Part = ({ title, children }: { title: string; children: ReactNode }) => <fieldset className="mt-4 rounded-xl border border-slate-700 p-3"><legend className="px-1 font-bold text-teal-400">{title}</legend>{children}</fieldset>;

export default function Editor({ initial, no, count, criteria, onChange, onClose }: { initial?: Scenario; no: number; count: number; criteria: Criteria; onChange: () => void; onClose: () => void }) {
  const [s, setS] = useState<Scenario>(() => initial ?? blank());
  const [msg, setMsg] = useState('');
  const kid = s.algorithm === 'jumpstart';
  const p: Patient = { ...blank().patient, ...s.patient };
  const set = (x: Partial<Patient>) => setS({ ...s, patient: { ...p, ...x } });
  const br = p.walk ? 'yes' : !kid && p.br === 'breaths' ? 'no' : p.br!;
  const clean: Patient = { walk: p.walk, br, rr: p.rr, bleed: p.bleed, ...(kid ? { pulse: p.pulse, avpu: p.avpu } : br === 'yes' ? { pulse: p.pulse, crt: p.crt, cmd: p.cmd } : {}) };
  const draft: Scenario = { ...s, patient: clean };
  const expected = path(criteria[s.algorithm], clean).category;
  const auto = byAlgorithm(draft);
  // дихальні дії задає алгоритм, решту обирає автор
  const chosen: Action[] = required(s.actions ? { ...draft, actions: s.actions } : draft).filter(x => x !== 'airway' && x !== 'breaths');
  const actions: Action[] = [...auto, ...chosen];
  const toggle = (x: Action) => setS({ ...s, actions: chosen.includes(x) ? chosen.filter(y => y !== x) : [...chosen, x] });

  const select = (label: string, value: string, options: [string, string][], on: (v: string) => void) =>
    <label className="block mt-2">{label}<select className="field" value={value} onChange={e => on(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
  const input = (label: string, value: string | number, on: (v: string) => void, type = 'text') =>
    <label className="block mt-2">{label}<input className="field" type={type} value={value} onChange={e => on(e.target.value)} /></label>;
  const yesNo = (label: string, value: boolean, on: (v: boolean) => void) => select(label, String(value), [['true', 'Так'], ['false', 'Ні']], v => on(v === 'true'));
  const save = () => {
    if (!s.title.trim() || (kid ? s.age > 8 : s.age <= 8)) return setMsg('Вкажіть назву та вік: JumpSTART до 8 років, START понад 8.');
    const item = { ...draft, actions, expected, description: s.scene || s.title, source_references: (s as Scenario & { source_references?: string[] }).source_references ?? ['Власний сценарій'] };
    if (!store(merge(mine(), [item]))) return setMsg('Не вдалося зберегти.');
    onChange(); onClose();
  };
  return <>
    <button className="btn" onClick={onClose}>← До списку задач</button>
    <h2 className="text-xl font-bold mt-3">{initial && s.id === initial.id ? `Задача №${no}` : `Нова задача (№${count + 1})`}</h2>
    <Part title="1. Постраждалий">
      {select('Алгоритм', s.algorithm, [['start', 'START (дорослі)'], ['jumpstart', 'JumpSTART (діти)']], v => setS({ ...s, algorithm: v as Scenario['algorithm'], age: v === 'start' ? 30 : 5, actions: undefined }))}
      {input('Назва', s.title, v => setS({ ...s, title: v }))}
      {select('Статус', s.status, [['DRAFT', 'Чернетка (прихована)'], ['DEMO', 'Демо'], ['PENDING_REVIEW', 'На перевірці'], ['VERIFIED', 'Перевірено'], ['DEPRECATED', 'Архів (прихована)']], v => setS({ ...s, status: v }))}
      {input('Вік', s.age, v => setS({ ...s, age: Number(v) }), 'number')}
      {input('Умови задачі (видно гравцеві)', s.scene ?? '', v => setS({ ...s, scene: v }))}
    </Part>
    <Part title="2. Оцінка стану">
      {yesNo('Ходить самостійно', p.walk, v => set({ walk: v }))}
      {!p.walk && select('Дихання', br, [['yes', 'Самостійне'], ['reposition', 'З’являється після відкриття шляхів'], ...(kid ? [['breaths', 'З’являється після 5 вдихів'] as [string, string]] : []), ['no', 'Не відновлюється']], v => set({ br: v as Patient['br'] }))}
      {!p.walk && br === 'yes' && input('Частота дихання за хвилину', p.rr!, v => set({ rr: Number(v) }), 'number')}
      {!p.walk && (kid || br === 'yes') && yesNo(kid ? 'Периферичний пульс є' : 'Радіальний пульс є', p.pulse!, v => set({ pulse: v }))}
      {!p.walk && br === 'yes' && (kid ? select('Свідомість', p.avpu!, [['A', 'При тямі'], ['V', 'Реагує на голос'], ['P_appropriate', 'Відсмикує на біль'], ['P_inappropriate', 'Поза на біль'], ['U', 'Не реагує']], v => set({ avpu: v }))
        : <>{input('Капілярне наповнення, с', p.crt!, v => set({ crt: Number(v) }), 'number')}{yesNo('Виконує команди', p.cmd!, v => set({ cmd: v }))}</>)}
    </Part>
    <Part title="3. Травми та дії">
      {yesNo('Масивна кровотеча з кінцівки', !!p.bleed, v => setS({ ...s, patient: { ...p, bleed: v }, actions: v ? [...chosen.filter(x => x !== 'tourniquet'), 'tourniquet'] : chosen.filter(x => x !== 'tourniquet') }))}
      <p className="mt-3">Що має зробити гравець:</p>
      {(Object.keys(ACTIONS) as Action[]).map(x => { const fixed = x === 'airway' || x === 'breaths'; return <label key={x} className={`flex min-h-[48px] items-center gap-3 ${fixed ? 'opacity-70' : ''}`}><input type="checkbox" className="h-6 w-6" checked={actions.includes(x)} disabled={fixed} onChange={() => toggle(x)} />{ACTIONS[x]}{fixed ? ' (за алгоритмом)' : ''}</label>; })}
      {!!p.bleed !== actions.includes('tourniquet') && <p className="text-amber-500">Турнікет не відповідає позначці про кровотечу.</p>}
    </Part>
    <Part title="4. Перевірка і збереження">
      <p>Категорія за алгоритмом:</p>
      <p className={`rounded-lg p-3 text-center font-extrabold text-slate-950 ${RESULT[expected][1]}`}>{RESULT[expected][0]}</p>
      <p className="mt-2">Дії: {actions.map(x => ACTIONS[x]).join(', ') || 'не потрібні'}.</p>
      <button className="btn bg-teal-400 text-slate-900" onClick={save}>Зберегти сценарій</button>
      {mine().some(x => x.id === s.id) && <button className="btn" onClick={() => { store(mine().filter(x => x.id !== s.id)); onChange(); onClose(); }}>{s.id.startsWith('my-') ? 'Видалити задачу' : 'Скасувати мої зміни'}</button>}
      {initial && s.id === initial.id && <button className="btn" onClick={() => { setS({ ...s, id: `my-${Date.now()}`, title: `${s.title} (копія)` }); setMsg('Це копія. Змініть її та збережіть як нову задачу.'); }}>Дублювати як нову</button>}
      <p role="status">{msg}</p>
    </Part>
  </>;
}
