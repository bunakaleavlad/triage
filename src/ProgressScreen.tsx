import { useState } from 'react';
import type { Criteria, Scenario } from './engine';
import { exportProgress, importProgress, loadProgress } from './storage';
import glossary from '../public/data/glossary-uk.json';

export default function ProgressScreen({ list, criteria }: { list: Scenario[]; criteria: Criteria }) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const p = loadProgress();
  return <>
    <h2 className="text-xl font-bold mt-3">Мій прогрес</h2>
    {(['start', 'jumpstart'] as const).map(g => {
      const done = list.filter(s => s.algorithm === g).map(s => p.scenarios[s.id]).filter(Boolean);
      return <section key={g} className="mt-3"><h3 className="font-bold">{g === 'start' ? 'START' : 'JumpSTART'}</h3>
        <p>Пройдено: {done.length}. Остання категорія правильна: {done.filter(x => x.correct).length}.</p>
        {Object.entries(criteria[g].nodes).filter(([id]) => p.skillProfile[id]).map(([id, n]) => { const k = p.skillProfile[id]; return <p key={id} className={k.incorrect ? 'text-amber-500' : ''}>{n.q} Правильно {k.correct}, помилок {k.incorrect}, {k.avgTimeSec.toFixed(1)} с</p>; })}
      </section>;
    })}
    <h3 className="font-bold mt-3">Іспити</h3>
    {p.examHistory.map(e => <p key={e.date}>{new Date(e.date).toLocaleString('uk-UA')}: {e.score} з 5, критичних помилок {e.criticalErrors}</p>)}
    <h3 className="font-bold mt-3">Перенесення прогресу</h3>
    <textarea className="w-full h-24 bg-slate-800 p-2" aria-label="Дані прогресу" value={text} onChange={e => setText(e.target.value)} />
    <button className="btn" onClick={() => { const data = exportProgress(); setText(data); navigator.clipboard?.writeText(data).then(() => setMsg('Скопійовано.'), () => setMsg('Скопіюйте текст вручну.')); }}>Експортувати</button>
    <button className="btn" onClick={() => setMsg(importProgress(text) ? 'Прогрес імпортовано.' : 'Не вдалося: перевірте вставлений текст.')}>Імпортувати</button>
    <p role="status">{msg}</p>
    <h3 className="font-bold mt-3">Глосарій</h3>
    {Object.entries(glossary).map(([k, v]) => <p key={k}><b>{k}</b>: {v}</p>)}
  </>;
}
