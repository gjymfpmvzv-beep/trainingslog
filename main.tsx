import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { ErrorBoundary } from './ErrorBoundary';
import { toast } from './toast';
import { requestPersistence } from './db';
import './styles.css';

registerSW({ immediate: true });

// Fehler, die sonst still verpuffen (z. B. beim Speichern), sichtbar machen.
window.addEventListener('unhandledrejection', (e) => {
  console.error(e.reason);
  toast(`Fehler: ${e.reason instanceof Error ? e.reason.message : String(e.reason)}`.slice(0, 140));
});
void requestPersistence();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
