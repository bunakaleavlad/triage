import type { Scenario } from './engine';
export const ACTIONS = { airway: 'Відкрити дихальні шляхи', breaths: 'Провести 5 рятувальних вдихів', tourniquet: 'Накласти турнікет', position: 'Позиціонувати постраждалого', observe: 'Повторно оцінити' };
export type Action = keyof typeof ACTIONS;
/** Дії, які визначає сам алгоритм */
export const byAlgorithm = ({ patient: p, algorithm }: Scenario): Action[] => [
  ...(p.br !== 'yes' && !p.walk ? ['airway' as const] : []),
  ...(algorithm === 'jumpstart' && !p.walk && (p.br === 'breaths' || p.br === 'no') && p.pulse ? ['breaths' as const] : []),
];
export const required = (s: Scenario): Action[] => s.actions ?? [...byAlgorithm(s), ...(s.patient.bleed ? ['tourniquet' as const] : [])];
/** Помилка: пропущено потрібну дію або виконано зайву. Позиціонування й повторна оцінка зайвими не вважаються. */
export const actionsWrong = (s: Scenario, done: string[]) => {
  const need = required(s);
  return need.some(x => !done.includes(x)) || done.some(x => !need.includes(x as Action) && x !== 'position' && x !== 'observe');
};
/** Дії, яких сортування не вимагає. Вони потрібні лише для плутанини. */
export const DISTRACTORS = { immobilize: 'Іммобілізувати кінцівку', iv: 'Підключити інфузію', analgesia: 'Ввести знеболювальне', cpr: 'Розпочати серцево-легеневу реанімацію' };
export type Done = Action | keyof typeof DISTRACTORS;
export const seeded = (key: string): number => { let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
