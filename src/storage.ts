import type { Category, Scenario } from './engine';
const KEY = 'triage-simulator-ua:progress';
const DAY = 86_400_000;
export interface Item { attempts: number; correct: boolean; wrongSteps?: string[]; due?: number; streak?: number; lastTimeSec?: number; bestTimeSec?: number }
export interface Skill { correct: number; incorrect: number; avgTimeSec: number }
export interface Progress { profileId: string; scenarios: Record<string, Item>; examHistory: { date: string; score: number; criticalErrors: number }[]; skillProfile: Record<string, Skill> }
export interface Result { s: Scenario; chosen: Category; wrong: string[]; actionError: boolean; sec: number; notes?: string[]; times: [string, number, boolean][] }

const empty = (): Progress => ({ profileId: crypto.randomUUID(), scenarios: {}, examHistory: [], skillProfile: {} });
export function loadProgress(): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw) return raw.scenarios ? { ...empty(), ...raw } : { ...empty(), scenarios: raw };
  } catch { /* пошкоджені дані */ }
  return empty();
}
export function saveProgress(p: Progress) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* сховище недоступне */ } }
export const exportProgress = () => JSON.stringify(loadProgress());
export function importProgress(json: string): boolean {
  try {
    const p = JSON.parse(json) as Progress;
    if (!p.profileId || !p.scenarios || !p.skillProfile || !Array.isArray(p.examHistory)) return false;
    saveProgress(p);
    return true;
  } catch { return false; }
}
export function record({ s, chosen, wrong, actionError, sec, times }: Result) {
  const p = loadProgress(), old = p.scenarios[s.id];
  const correct = chosen === s.expected;
  const item: Item = { attempts: (old?.attempts ?? 0) + 1, correct, lastTimeSec: sec, bestTimeSec: Math.min(sec, old?.bestTimeSec ?? sec) };
  if (!correct || wrong.length || actionError) Object.assign(item, { wrongSteps: wrong, streak: 0, due: Date.now() + DAY });
  else if (old?.due) {
    // інтервальне повторення: 1, 3, 7 днів
    const streak = (old.streak ?? 0) + 1;
    if (streak < 3) Object.assign(item, { wrongSteps: old.wrongSteps, streak, due: Date.now() + [1, 3, 7][streak] * DAY });
  }
  p.scenarios[s.id] = item;
  for (const [id, t, ok] of times) {
    const k = p.skillProfile[id] ?? { correct: 0, incorrect: 0, avgTimeSec: 0 };
    const n = k.correct + k.incorrect;
    p.skillProfile[id] = { correct: k.correct + +ok, incorrect: k.incorrect + +!ok, avgTimeSec: (k.avgTimeSec * n + t) / (n + 1) };
  }
  saveProgress(p);
}
export function recordExam(results: Result[]) {
  const p = loadProgress();
  const score = results.filter(r => r.chosen === r.s.expected).length;
  p.examHistory.push({ date: new Date().toISOString(), score, criticalErrors: results.length - score });
  saveProgress(p);
}
