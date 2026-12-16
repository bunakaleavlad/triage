import { useEffect, useState, type ReactNode } from 'react';

/** Простий замок інтерфейсу. Це не захист даних: застосунок не має сервера. */
export default function Lock({ children }: { children: ReactNode }) {
  const [hash, setHash] = useState<string | null>();
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { fetch('./data/access.json').then(r => r.json()).then(d => setHash(d.hash ?? null)).catch(() => setHash(null)); }, []);
  const check = async () => {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value.trim()));
    const hex = [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (hex === hash) setOpen(true); else setMsg('Неправильний пароль.');
  };
  if (hash === undefined) return <p>Завантаження…</p>;
  if (hash === null || open) return <>{children}</>;
  return <>
    <label className="block mt-4">Пароль редактора<input className="field" type="password" value={value} onChange={e => setValue(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void check(); }} /></label>
    <button className="btn" onClick={() => void check()}>Увійти</button>
    <p role="status">{msg}</p>
  </>;
}
