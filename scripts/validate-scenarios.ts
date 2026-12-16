import { existsSync, readFileSync } from 'node:fs';
import { merge } from '../src/custom.ts';
import { path, type Criteria, type Scenario } from '../src/engine.ts';
const read = <T>(f: string): T => JSON.parse(readFileSync(`public/data/${f}`, 'utf8')) as T;
const criteria = read<Criteria>('criteria.json');
const own = existsSync('public/data/custom.json') ? read<Scenario[]>('custom.json') : [];
const list = merge(read<Scenario[]>('scenarios.json'), own);
const errors: string[] = [];
for (const [name, a] of Object.entries(criteria)) {
  if (!a.nodes[a.entry] || !a.source) errors.push(`${name}: немає входу або джерела`);
  for (const [id, n] of Object.entries(a.nodes)) {
    if (!id.startsWith(name === 'start' ? 'START-' : 'JS-')) errors.push(`${id}: чужий алгоритм`);
    for (const [, next] of Object.values(n.o))
      if (!a.nodes[next] && !['MINOR', 'DELAYED', 'IMMEDIATE', 'EXPECTANT'].includes(next)) errors.push(`${id}: перехід ${next}`);
  }
}
const cats = ['MINOR', 'DELAYED', 'IMMEDIATE', 'EXPECTANT'];
for (const [name, a] of Object.entries(criteria)) {
  const seen = new Set<string>();
  const walk = (id: string, trail: string[]) => {
    if (!a.nodes[id]) return;
    if (trail.includes(id)) { errors.push(`${name}: цикл ${id}`); return; }
    seen.add(id);
    for (const [, next] of Object.values(a.nodes[id].o)) walk(next, [...trail, id]);
  };
  walk(a.entry, []);
  for (const [id, n] of Object.entries(a.nodes)) {
    if (!seen.has(id)) errors.push(`${id}: недосяжний`);
    if (Object.keys(n.o).length < 2) errors.push(`${id}: бракує відповідей`);
  }
}
const ids = new Set<string>(), cases = new Map<string, string>();
for (const s of list) {
  if (ids.has(s.id)) errors.push(`${s.id}: повтор id`);
  ids.add(s.id);
  const key = s.algorithm + JSON.stringify(s.patient);
  if (cases.has(key) && cases.get(key) !== s.expected) errors.push(`${s.id}: суперечлива категорія`);
  cases.set(key, s.expected);
  if (!cats.includes(s.expected)) errors.push(`${s.id}: категорія`);
  if (!(s as Scenario & { source_references?: string[] }).source_references?.length) errors.push(`${s.id}: немає джерела`);
  try {
    const got = path(criteria[s.algorithm], s.patient).category;
    if (got !== s.expected) errors.push(`${s.id}: ${got} замість ${s.expected}`);
    if (!['DRAFT', 'DEMO', 'PENDING_REVIEW', 'VERIFIED', 'DEPRECATED'].includes(s.status)) errors.push(`${s.id}: статус`);
  } catch (e) { errors.push(`${s.id}: ${String(e)}`); }
}
console.log(errors.length ? errors.join('\n') : `OK: ${list.length} сценаріїв`);
process.exit(errors.length ? 1 : 0);
