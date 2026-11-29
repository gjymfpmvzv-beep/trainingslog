import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ErrorBoundary } from './ErrorBoundary';
import { Icon } from './icons';

const CLOSE_MS = 180;
type Ptr = { clientY: number; target: EventTarget | null; currentTarget: HTMLElement; pointerId: number };
const reducedMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/**
 * Blatt-Fenster von unten wie bei iOS: fährt weich herein, lässt sich am Griff
 * nach unten ziehen und schließt mit Escape, Tipp auf den Hintergrund oder ✕.
 */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  // Aktuelle Schließen-Funktion merken, ohne den Effekt bei jedem Rendern neu zu starten.
  const close = useRef(onClose);
  close.current = onClose;
  const [closing, setClosing] = useState(false);
  const [drag, setDrag] = useState(0);
  const start = useRef<{ y: number; t: number } | null>(null);
  const done = useRef(false);

  const dismiss = () => {
    if (done.current) return;
    done.current = true;
    if (reducedMotion()) {
      close.current?.();
      return;
    }
    setClosing(true);
    window.setTimeout(() => close.current?.(), CLOSE_MS);
  };
  const dismissRef = useRef(dismiss);
  dismissRef.current = dismiss;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dismissRef.current?.();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  // Ziehen am Griff oder an der Kopfzeile: nach unten folgt das Blatt dem Finger.
  const onDown = (e: Ptr) => {
    if ((e.target as HTMLElement).closest('button')) return;
    start.current = { y: e.clientY, t: Date.now() };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: Ptr) => {
    if (!start.current) return;
    setDrag(Math.max(0, e.clientY - start.current.y));
  };
  const onUp = (e: Ptr) => {
    if (!start.current) return;
    const dy = Math.max(0, e.clientY - start.current.y);
    const speed = dy / Math.max(1, Date.now() - start.current.t);
    start.current = null;
    if (dy > 120 || (dy > 30 && speed > 0.6)) dismiss();
    else setDrag(0);
  };

  const dragging = drag > 0 && start.current !== null;

  // Direkt in <body> rendern: unabhängig von Karten, Scroll-Containern und Ebenen der Seite.
  return createPortal(
    <div
      className={`sheet-backdrop${closing ? ' closing' : ''}`}
      onClick={(e) => {
        // Nur ein Tipp auf den Hintergrund selbst schließt – nie ein durchgereichtes Ereignis.
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        className={`sheet${closing ? ' closing' : ''}${dragging ? ' dragging' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={drag > 0 && !closing ? { transform: `translateY(${drag}px)` } : undefined}
      >
        <div className="sheet-grip" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span className="grabber" aria-hidden="true" />
          <div className="sheet-head">
            <h2>{title}</h2>
            <button className="icon sheet-close" onClick={dismiss} aria-label="Schließen">
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>
        <div className="sheet-body">
          <ErrorBoundary label={title}>{children}</ErrorBoundary>
        </div>
      </div>
    </div>,
    document.body,
  );
}
