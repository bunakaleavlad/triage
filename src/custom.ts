import type { Scenario } from './engine';
const KEY = 'triage-simulator-ua:custom';
export const mine = (): Scenario[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Scenario[]; } catch { return []; } };
export const store = (l: Scenario[]) => { try { localStorage.setItem(KEY, JSON.stringify(l)); return true; } catch { return false; } };
/** Пізніший сценарій з тим самим id замінює попередній */
export const merge = (...lists: Scenario[][]) => [...new Map(lists.flat().map(s => [s.id, s])).values()];
