import { useEffect, useState } from 'react';
import { HashRouter, Link, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { answer, path, type Category, type Criteria, type Scenario } from './engine';
import Admin from './Admin';
import { ACTIONS, DISTRACTORS, actionsWrong, required, type Action, type Done } from './actions';
import { CHECKS, availableChecks, checkValue, isExtra, needFor, shuffle, type Check } from './checks';
import Lock from './Lock';
import { merge, mine } from './custom';
import { tg } from './tg';
import ProgressScreen from './ProgressScreen';
import { loadProgress, record, recordExam, type Result } from './storage';

const CATS: [Category, string, string][] = [['IMMEDIATE', 'ЧЕРВОНИЙ', 'bg-red-500'], ['DELAYED', 'ЖОВТИЙ', 'bg-amber-500'], ['MINOR', 'ЗЕЛЕНИЙ', 'bg-emerald-500'], ['EXPECTANT', 'ЧОРНИЙ', 'bg-gray-500']];
const label = (c: Category) => CATS.find(x => x[0] === c)?.[1];
interface Data { list: Scenario[]; all: Scenario[]; criteria: Criteria }

function Review({ r, criteria, num }: { r: Result; criteria: Criteria; num?: number }) {
  const a = criteria[r.s.algorithm];
  return <div className="mt-3 border-t border-teal-400 pt-3">
    <p className="font-bold">{num ? `№${num}. ` : ''}{r.s.title}: {r.chosen === r.s.expected ? 'категорія правильна' : 'критична помилка'}</p>
    <p>Ваша: {label(r.chosen)}. Правильна: {label(r.s.expected)}.</p>
    <p className={r.actionError ? 'text-amber-500' : ''}>{r.actionError ? 'Помилка в діях. ' : ''}Потрібні дії: {required(r.s).map(x => ACTIONS[x]).join(', ') || 'жодних'}.</p>
    {r.notes?.map(x => <p key={x} className="text-amber-500">{x}</p>)}
    <ol className="list-decimal pl-5 my-2">{path(a, r.s.patient).steps.map(x => <li key={x}>{a.nodes[x].q} <b>{a.nodes[x].o[answer(x, r.s.patient)][0]}</b></li>)}</ol>
    <p className="text-sm">Джерело: {a.source}</p>
  </div>;
}

function Run({ s, no, criteria, explain, onDone }: { s: Scenario; no?: number; criteria: Criteria; explain?: boolean; onDone: (r: Result) => void }) {
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [chosen, setChosen] = useState<Category>();
  const [done, setDone] = useState<Done[]>([]);
  const [shown, setShown] = useState<Check[]>([]);
  const [t0] = useState(Date.now);
  const [last, setLast] = useState(Date.now);
  const [times, setTimes] = useState<Result['times']>([]);
  const a = criteria[s.algorithm];
  const ids = Object.keys(a.nodes);
  const { steps } = path(a, s.patient);
  const step = explain ? steps[i] : undefined; // покрокові запитання лише в навчанні
  const finish = (c: Category, actionError = false) => {
    const key = steps[steps.length - 1], ok = c === s.expected, sec = Math.round((Date.now() - t0) / 1000);
    // кроки, для яких не вистачило оглядових даних
    const missed = explain ? [] : steps.filter(x => needFor(x, s).some(k => !shown.includes(k)));
    const label = (x: string) => (DISTRACTORS as Record<string, string>)[x] ?? CHECKS[x as Check];
    const extraChecks = shown.filter(k => isExtra(s, k)), extraActs = done.filter(x => x in DISTRACTORS);
    const notes = explain ? [] : [
      ...(missed.length ? [`Не перевірено: ${[...new Set(missed.flatMap(x => needFor(x, s).filter(k => !shown.includes(k))))].map(label).join(', ')}.`] : []),
      ...(extraChecks.length ? [`Зайві перевірки (алгоритм їх не використовує): ${extraChecks.map(label).join(', ')}.`] : []),
      ...(extraActs.length ? [`Зайві дії: ${extraActs.map(label).join(', ')}.`] : [])];
    const bad = [...new Set([...(ok ? [] : [key]), ...missed])];
    const r: Result = { s, chosen: c, actionError, sec, notes, wrong: explain ? wrong : bad, times: explain ? times : [[key, sec, ok && !missed.includes(key)]] };
    record(r);
    onDone(r);
  };
  const pick = (k: string) => {
    if (!step) return;
    const right = answer(step, s.patient);
    if (k !== right) setWrong([...wrong, step]);
    setTimes([...times, [step, (Date.now() - last) / 1000, k === right]]);
    setLast(Date.now());
    const [text, next] = a.nodes[step].o[right];
    if (explain) setNote(`${k === right ? 'Правильно' : 'Неправильно'}. ${a.nodes[step].q} ${text}: ${a.nodes[next] ? 'переходимо далі' : `категорія ${label(next as Category)}`}.`);
    setI(i + 1);
  };
  return <>
    <h2 className="text-xl font-bold mt-3">{no ? `№${no}. ` : ''}{explain || !/Межова|Апное|порога|наповнення|реакції|дихання|пульсу|Вдихи|шляхів|поза/.test(s.title) ? s.title : 'Постраждалий'}, вік: {s.age}</h2>
    <p className="text-sm text-teal-400">{s.algorithm === 'start' ? 'START (дорослі)' : 'JumpSTART (діти)'}</p>
    {explain ? <p className="my-2">{s.description}</p> : <>
      {s.scene && <p className="my-2">{s.scene}</p>}
      <p className="mt-3 font-semibold">Огляд: натисніть, що перевіряєте</p>
      <div className="grid grid-cols-2 gap-x-2">{shuffle(s, availableChecks(s)).map(k => <button key={k} disabled={shown.includes(k)} className={`btn text-sm ${shown.includes(k) ? 'border-teal-400 text-teal-400' : ''}`} onClick={() => setShown([...shown, k])}>{shown.includes(k) ? `${CHECKS[k]}: ${checkValue(s, k)}` : CHECKS[k]}</button>)}</div>
      {done.includes('airway') && s.patient.br !== 'yes' && !s.patient.walk && <p className="mt-2">Після відкриття дихальних шляхів: <b>{s.patient.br === 'reposition' ? 'дихання відновилося' : 'дихання не відновилося'}</b></p>}
      {done.includes('breaths') && s.patient.br !== 'yes' && !s.patient.walk && <p className="mt-2">Після 5 вдихів: <b>{!done.includes('airway') ? 'спочатку відкрийте дихальні шляхи' : s.patient.br !== 'no' ? 'дихання відновилося' : 'дихання не відновилося'}</b></p>}
      <p className="mt-3 font-semibold">Дії</p>
      {shuffle<Done>(s, [...(Object.keys(ACTIONS) as Action[]), ...(Object.keys(DISTRACTORS) as Done[])]).map(x => <label key={x} className="flex min-h-[56px] items-center gap-3"><input type="checkbox" className="h-6 w-6" checked={done.includes(x)} disabled={done.includes(x) || (x === 'breaths' && !done.includes('airway'))} onChange={() => setDone([...done, x])} />{x in DISTRACTORS ? DISTRACTORS[x as keyof typeof DISTRACTORS] : ACTIONS[x as Action]}</label>)}
    </>}
    {explain && <progress className="w-full" value={i} max={steps.length} />}
    {note && <p className="text-teal-400">{note}</p>}
    {step ? <>
      <p className="mt-3 font-semibold">{a.nodes[step].q}</p>
      {Object.entries(a.nodes[step].o).map(([k, [text]]) => <button className="btn" key={k} onClick={() => pick(k)}>{text}</button>)}
    </> : !chosen ? <>
      <p className="mt-3 font-semibold">Яку категорію присвоюєте?</p>
      <div className="grid grid-cols-2 gap-3">{CATS.map(([c, text, color]) => <button className={`btn min-h-[76px] text-lg font-extrabold border-0 text-slate-950 ${color}`} key={c} onClick={() => {
        tg?.HapticFeedback?.impactOccurred('medium');
        if (!explain) finish(c, actionsWrong(s, done));
        else if (c === 'IMMEDIATE' && required(s).includes('tourniquet')) setChosen(c);
        else finish(c);
      }}>{text}</button>)}</div>
    </> : <>
      <p className="mt-3">Масивна кровотеча з кінцівки. Ваша дія?</p>
      <button className="btn" onClick={() => finish(chosen)}>Накласти турнікет</button>
      <button className="btn" onClick={() => finish(chosen, true)}>Не накладати</button>
    </>}
    {explain && <details open className="mt-4 text-sm"><summary>Блок-схема алгоритму</summary><ol className="list-decimal pl-5">{ids.map(id => <li key={id} className={id === step ? 'text-teal-400 font-bold' : 'opacity-60'}>{a.nodes[id].q} {Object.values(a.nodes[id].o).map(([t, n]) => `${t} → ${a.nodes[n] ? `крок ${ids.indexOf(n) + 1}` : label(n as Category)}`).join('; ')}</li>)}</ol></details>}
  </>;
}

function Single({ all, criteria }: Data) {
  const { mode, id } = useParams();
  const [result, setResult] = useState<Result>();
  const s = all.find(x => x.id === id);
  const no = all.findIndex(x => x.id === id) + 1;
  if (!s) return <p>Сценарій не знайдено.</p>;
  return result ? <><Review r={result} criteria={criteria} num={no} /><button className="btn" onClick={() => setResult(undefined)}>Повторити</button></>
    : <Run s={s} no={no} criteria={criteria} explain={mode === 'learn'} onDone={setResult} />;
}

const pickRandom = (list: Scenario[], n: number) => [...list].sort(() => Math.random() - 0.5).slice(0, n);
// терміновість: чим більше число, тим вищий пріоритет
const RANK: Record<Category, number> = { EXPECTANT: 0, MINOR: 1, DELAYED: 2, IMMEDIATE: 3 };

/** Іспит (mass = false) та масове сортування (mass = true) */
function Session({ list, all, criteria, mass, speed }: Data & { mass?: boolean; speed?: boolean }) {
  const [set] = useState(() => pickRandom(list, speed ? 10 : 5));
  const [results, setResults] = useState<Result[]>([]);
  const [current, setCurrent] = useState<Scenario>();
  const [start] = useState(Date.now);
  const [sec, setSec] = useState(0);
  const done = results.length === set.length;
  useEffect(() => {
    if (done) return;
    const t = setInterval(() => setSec(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(t);
  }, [done, start]);
  const left = set.filter(s => !results.some(r => r.s.id === s.id));
  const s = mass ? current : left[0];
  const ok = results.filter(r => r.chosen === r.s.expected).length;
  return <>
    <p className="mt-2">Час: {sec} с. Оцінено: {results.length} з {set.length}.</p>
    {speed && !done && <p className="font-bold text-teal-400">Цей постраждалий: {Math.max(0, sec - results.reduce((t, r) => t + r.sec, 0))} с</p>}
    {done ? <>
      <h2 className="text-xl font-bold">Підсумок</h2>
      <p>Правильних категорій: {ok}. Критичних помилок: {set.length - ok}.</p>
      <p className="text-red-400">Завищено категорію: {results.filter(r => RANK[r.chosen] > RANK[r.s.expected]).length}. Забирає допомогу в тих, кому вона потрібніша.</p>
      <p className="text-amber-500">Занижено категорію: {results.filter(r => RANK[r.chosen] < RANK[r.s.expected]).length}. Постраждалий може не дочекатися допомоги.</p>
      {speed && <p>Середній час: {(results.reduce((t, r) => t + r.sec, 0) / results.length).toFixed(1)} с. {results.map((r, n) => `№${n + 1}: ${r.sec} с`).join(', ')}.</p>}
      {results.map(r => <Review key={r.s.id} r={r} criteria={criteria} num={all.findIndex(x => x.id === r.s.id) + 1} />)}
    </> : s ? <Run key={s.id} s={s} no={all.findIndex(x => x.id === s.id) + 1} criteria={criteria} onDone={r => { if (!mass && !speed && results.length + 1 === set.length) recordExam([...results, r]); setResults([...results, r]); setCurrent(undefined); window.scrollTo(0, 0); }} />
      : left.map(x => <button className="btn text-left" key={x.id} onClick={() => setCurrent(x)}><b>Постраждалий {set.indexOf(x) + 1}</b>, вік: {x.age}, {x.patient.walk ? 'ходить' : 'не ходить'}</button>)}
  </>;
}

function Mistakes({ list, criteria }: Data) {
  const saved = loadProgress().scenarios;
  const queue = list.filter(s => saved[s.id]?.due).sort((x, y) => saved[x.id].due! - saved[y.id].due!);
  const counts: Record<string, number> = {};
  queue.forEach(s => saved[s.id].wrongSteps?.forEach(x => { counts[x] = (counts[x] ?? 0) + 1; }));
  return <>
    <h2 className="text-xl font-bold mt-3">Повторення помилок</h2>
    {!queue.length && <p>Черга порожня. Пройдіть сценарії в практиці або на іспиті.</p>}
    {Object.entries(counts).map(([x, n]) => <p key={x}>{criteria[x.startsWith('JS') ? 'jumpstart' : 'start'].nodes[x].q} Помилок: {n}</p>)}
    {queue.map(s => <Link className="btn" key={s.id} to={`/practice/${s.id}`}>{s.title}: {saved[s.id].due! <= Date.now() ? 'час повторити' : `повторити ${new Date(saved[s.id].due!).toLocaleDateString('uk-UA')}`}</Link>)}
  </>;
}

function Home() {
  const items: [string, string, string, boolean][] = [['/learn', 'Навчання', 'з підказками', true], ['/practice', 'Практика', 'самостійно', true], ['/exam', 'Іспит', '5 задач', false], ['/speed', 'На швидкість', '10 задач', false], ['/mass', 'Масове сортування', '5 постраждалих', false], ['/mistakes', 'Мої помилки', 'повторення', false], ['/progress', 'Мій прогрес', 'статистика', false], ['/admin', 'Адміністратор', 'задачі', false]];
  return <>
    <h1 className="text-2xl font-extrabold">Тренажер медичного сортування</h1>
    <div className="grid grid-cols-2 gap-x-2">{items.map(([to, t, hint, main]) => <Link key={to} to={to} className={`btn min-h-[84px] flex-col ${main ? 'bg-teal-400 text-slate-900' : ''}`}><span>{t}</span><span className="text-xs font-normal opacity-80">{hint}</span></Link>)}</div>
  </>;
}

function TaskList({ list, all, mode }: Data & { mode: 'learn' | 'practice' }) {
  const saved = loadProgress().scenarios;
  return <>
    <h2 className="text-xl font-bold mt-3">{mode === 'learn' ? 'Навчання' : 'Практика'}</h2>
    <p className="text-slate-400">{mode === 'learn' ? 'Покроково, з поясненнями та блок-схемою.' : 'Самостійно: огляд, дії та категорія.'} Оберіть задачу.</p>
    {list.length > 0 && <Link className="btn bg-teal-400 text-slate-900" to={`/${mode}/${list[Math.floor(Math.random() * list.length)].id}`}>Випадкова задача</Link>}
    {(['start', 'jumpstart'] as const).map(g => <section key={g}>
      <h3 className="mt-5 font-bold">{g === 'start' ? 'START, дорослі' : 'JumpSTART, діти'}</h3>
      <div className="grid grid-cols-5 gap-x-2">{list.filter(s => s.algorithm === g).map(s => <Link key={s.id} aria-label={`Задача ${all.indexOf(s) + 1}`} to={`/${mode}/${s.id}`} className={`btn ${saved[s.id] ? (saved[s.id].correct ? 'border-teal-400 text-teal-400' : 'border-amber-500 text-amber-500') : ''}`}>{all.indexOf(s) + 1}</Link>)}</div>
    </section>)}
  </>;
}

function Pages(d: Data & { extra: Scenario[]; onChange: () => void }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const back = () => navigate('/');
    if (pathname === '/') tg?.BackButton?.hide(); else tg?.BackButton?.show();
    tg?.BackButton?.onClick(back);
    return () => tg?.BackButton?.offClick(back);
  }, [pathname, navigate]);
  return <>
    {pathname !== '/' && <Link to="/">← На головну</Link>}
    <Routes key={pathname}>
      <Route path="/" element={<Home />} />
      <Route path="/learn" element={<TaskList {...d} mode="learn" />} />
      <Route path="/practice" element={<TaskList {...d} mode="practice" />} />
      <Route path="/exam" element={<Session {...d} />} />
      <Route path="/speed" element={<Session {...d} speed />} />
      <Route path="/mass" element={<Session {...d} mass />} />
      <Route path="/admin" element={<Lock><Admin {...d} /></Lock>} />
      <Route path="/progress" element={<ProgressScreen {...d} />} />
      <Route path="/mistakes" element={<Mistakes {...d} />} />
      <Route path="/:mode/:id" element={<Single {...d} />} />
    </Routes>
  </>;
}

export default function App() {
  const [data, setData] = useState<{ list: Scenario[]; criteria: Criteria }>();
  const [failed, setFailed] = useState(false);
  const [extra, setExtra] = useState<Scenario[]>([]);
  const [, setVersion] = useState(0);
  useEffect(() => { fetch('./data/custom.json').then(r => r.json()).then(setExtra).catch(() => setExtra([])); }, []);
  useEffect(() => {
    const get = (f: string) => fetch(`./data/${f}.json`).then(r => { if (!r.ok) throw new Error(); return r.json(); });
    Promise.all([get('scenarios'), get('criteria')]).then(([list, criteria]) => setData({ list, criteria })).catch(() => setFailed(true));
  }, []);
  if (!data) return <p className="p-4">{failed ? 'Не вдалося завантажити дані. Оновіть сторінку.' : 'Завантаження…'}</p>;
  const all = merge(data.list, extra, mine());
  return <HashRouter><main className="max-w-md mx-auto p-4"><Pages criteria={data.criteria} list={all.filter(s => !['DRAFT', 'DEPRECATED'].includes(s.status))} all={all} extra={extra} onChange={() => setVersion(v => v + 1)} /></main></HashRouter>;
}
