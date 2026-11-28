import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ErrorBoundary } from './ErrorBoundary';

/** Einfaches Bottom-Sheet. Schließt mit Escape oder Tipp auf den Hintergrund. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  // Aktuelle Schließen-Funktion merken, ohne den Effekt bei jedem Rendern neu zu starten.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current?.();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  // Direkt in <body> rendern: unabhängig von Karten, Scroll-Containern und Ebenen der Seite.
  return createPortal(
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        // Nur ein Tipp auf den Hintergrund selbst schließt – nie ein durchgereichtes Ereignis.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon" onClick={onClose} aria-label="Schließen">
            ✕
          </button>
        </div>
        <div className="sheet-body">
          <ErrorBoundary label={title}>{children}</ErrorBoundary>
        </div>
      </div>
    </div>,
    document.body,
  );
}
