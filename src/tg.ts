interface WebApp { initData: string; ready(): void; expand(): void; setHeaderColor?(c: string): void; setBackgroundColor?(c: string): void; disableVerticalSwipes?(): void;
  BackButton?: { show(): void; hide(): void; onClick(f: () => void): void; offClick(f: () => void): void }; HapticFeedback?: { impactOccurred(s: string): void } }
export const tg = (window as Window & { Telegram?: { WebApp: WebApp } }).Telegram?.WebApp;
