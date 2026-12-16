import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const password = process.argv[2]?.trim();
if (!password || password.length < 8) { console.log('Пароль має бути не коротший за 8 символів.'); process.exit(1); }
writeFileSync('public/data/access.json', JSON.stringify({ hash: createHash('sha256').update(password).digest('hex') }));
console.log('Пароль встановлено.');
