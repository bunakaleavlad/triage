import { createRoot } from 'react-dom/client';
import App from './App';
import { tg } from './tg';
import './index.css';

tg?.ready();
tg?.expand();
if (tg?.initData) {
  tg.setHeaderColor?.('#0B1220');
  tg.setBackgroundColor?.('#0B1220');
  tg.disableVerticalSwipes?.();
}
// службові дані Telegram у hash не мають потрапити в HashRouter
if (location.hash.startsWith('#tgWebApp')) history.replaceState(null, '', location.pathname + location.search + '#/');
createRoot(document.getElementById('root')!).render(<App />);
