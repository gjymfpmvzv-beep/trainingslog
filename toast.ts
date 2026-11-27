import { useSyncExternalStore } from 'react';

/** Kurze Meldung unten am Bildschirm, z. B. „Neue Bestleistung“. */
let message: { text: string; id: number } | null = null;
const listeners = new Set<() => void>();
let timer: number | undefined;

export function toast(text: string) {
  message = { text, id: Date.now() };
  listeners.forEach((l) => l());
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    message = null;
    listeners.forEach((l) => l());
  }, 2600);
}

export function useToast() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => message,
  );
}
