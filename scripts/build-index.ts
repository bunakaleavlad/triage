import { readFileSync, writeFileSync } from 'node:fs';
const list = JSON.parse(readFileSync('public/data/scenarios.json', 'utf8')) as { id: string; algorithm: string }[];
const ids = (a: string) => list.filter(s => s.algorithm === a).map(s => s.id);
writeFileSync('public/data/index.json', JSON.stringify({ start: ids('start'), jumpstart: ids('jumpstart') }));
