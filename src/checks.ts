import type { Scenario } from './engine';
import { seeded } from './actions';

export const CHECKS = { walk: 'Ходіння', breath: 'Дихання', rr: 'Частота дихання', pulse: 'Пульс', crt: 'Капілярне наповнення', cmd: 'Прості команди', avpu: 'Свідомість', bleed: 'Кровотеча', bp: 'Артеріальний тиск', spo2: 'Сатурація SpO₂', temp: 'Температура', glucose: 'Глюкоза' };
export type Check = keyof typeof CHECKS;
const AVPU: Record<string, string> = { A: 'при тямі', V: 'реагує на голос', P_appropriate: 'на біль відсмикує кінцівку', P_inappropriate: 'на біль випрямляє кінцівки', U: 'не реагує' };
const DISTRACT: Check[] = ['bp', 'spo2', 'temp', 'glucose'];

export const availableChecks = (s: Scenario): Check[] => ['walk', 'breath', 'rr', 'pulse', 'crt', s.algorithm === 'start' ? 'cmd' : 'avpu', 'bleed', ...DISTRACT];
/** Перевірки, яких алгоритм не використовує. Це не помилка, але марна трата часу. */
export const isExtra = (s: Scenario, c: Check) => DISTRACT.includes(c) || (s.algorithm === 'jumpstart' && c === 'crt');
/** Що потрібно перевірити, щоб пройти крок алгоритму */
export const needFor = (stepId: string, s: Scenario): Check[] => ({
  'START-01': ['walk'], 'JS-01': ['walk'], 'START-02': ['breath'], 'JS-02': ['breath'], 'JS-03': ['pulse'], 'START-04': ['rr'], 'JS-05': ['rr'],
  'START-05': s.patient.pulse ? ['pulse', 'crt'] : ['pulse'], 'START-06': ['cmd'], 'JS-06': ['pulse'], 'JS-07': ['avpu'],
} as Record<string, Check[]>)[stepId] ?? [];
export const shuffle = <T extends string>(s: Scenario, a: T[]): T[] => [...a].sort((x, y) => seeded(s.id + x) - seeded(s.id + y));

export function checkValue(s: Scenario, c: Check): string {
  const p = s.patient;
  const n = (k: string, a: number, b: number) => Math.round(a + seeded(s.id + k) * (b - a));
  const low = p.pulse === false || (p.crt ?? 0) > 2;
  switch (c) {
    case 'walk': return p.walk ? 'ходить' : 'не ходить';
    case 'breath': return p.br === 'yes' ? 'самостійне' : 'відсутнє';
    case 'rr': return p.br === 'yes' ? `${p.rr}/хв` : 'не визначається';
    case 'pulse': return p.pulse === undefined ? 'немає даних' : p.pulse ? 'є' : 'немає';
    case 'crt': return p.crt !== undefined ? `${p.crt} с` : p.pulse === false ? '3 с' : '1,5 с';
    case 'cmd': return p.cmd === undefined ? 'немає даних' : p.cmd ? 'виконує' : 'не виконує';
    case 'avpu': return AVPU[p.avpu ?? 'A'];
    case 'bleed': return p.bleed ? 'масивна' : 'масивної немає';
    case 'bp': return p.pulse === false ? 'не визначається' : low ? `${n('a', 70, 90)}/${n('b', 40, 55)}` : `${n('a', 100, 135)}/${n('b', 60, 85)}`;
    case 'spo2': return p.br === 'yes' ? `${n('s', low ? 88 : 94, low ? 93 : 99)}%` : 'не визначається';
    case 'temp': return `${(36 + seeded(s.id + 't') * 1.4).toFixed(1).replace('.', ',')} °C`;
    case 'glucose': return `${(4.5 + seeded(s.id + 'g') * 3).toFixed(1).replace('.', ',')} ммоль/л`;
  }
}
