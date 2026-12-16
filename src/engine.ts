export type Category = 'MINOR' | 'DELAYED' | 'IMMEDIATE' | 'EXPECTANT';
export interface Patient { walk: boolean; br?: 'yes' | 'reposition' | 'breaths' | 'no'; rr?: number; pulse?: boolean; crt?: number; cmd?: boolean; avpu?: string; bleed?: boolean }
export interface Scenario { id: string; age: number; title: string; scene?: string; actions?: ('airway' | 'breaths' | 'tourniquet' | 'position' | 'observe')[]; description: string; expected: Category; status: string; algorithm: 'start' | 'jumpstart'; patient: Patient }
export interface Algorithm { entry: string; source: string; nodes: Record<string, { q: string; o: Record<string, [string, string]> }> }
export type Criteria = Record<Scenario['algorithm'], Algorithm>;

const need = <T>(v: T | undefined): T => { if (v === undefined) throw new Error('Бракує даних пацієнта'); return v; };
const yn = (v: boolean) => (v ? 'yes' : 'no');

/** Правильна відповідь на критерій за клінічними даними */
export function answer(id: string, p: Patient): string {
  switch (id) {
    case 'START-01': case 'JS-01': return yn(p.walk);
    case 'START-02': case 'JS-02': return yn(need(p.br) === 'yes');
    case 'START-03': case 'JS-02A': return yn(need(p.br) === 'reposition');
    case 'JS-03': return yn(need(p.pulse));
    case 'JS-04': return yn(need(p.br) === 'breaths');
    case 'START-04': return need(p.rr) > 30 ? 'high' : 'ok';
    case 'JS-05': return need(p.rr) < 15 || need(p.rr) > 45 ? 'bad' : 'ok';
    case 'START-05': return !need(p.pulse) || (p.crt ?? 0) > 2 ? 'bad' : 'ok';
    case 'START-06': return yn(need(p.cmd));
    case 'JS-06': return yn(need(p.pulse));
    case 'JS-07': return ['U', 'P_inappropriate'].includes(need(p.avpu)) ? 'bad' : 'ok';
    default: throw new Error(`Невідомий критерій ${id}`);
  }
}

export function path(a: Algorithm, p: Patient): { steps: string[]; category: Category } {
  const steps: string[] = [];
  let id = a.entry;
  while (a.nodes[id]) {
    if (steps.includes(id)) throw new Error('Цикл');
    steps.push(id);
    id = need(a.nodes[id].o[answer(id, p)])[1];
  }
  if (!['MINOR', 'DELAYED', 'IMMEDIATE', 'EXPECTANT'].includes(id)) throw new Error(`Хибний перехід ${id}`);
  return { steps, category: id as Category };
}
