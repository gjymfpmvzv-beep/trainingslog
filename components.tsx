import type { ReactNode } from 'react';

export const fmt = (n: number | null | undefined, digits = 0): string =>
  n === null || n === undefined || !Number.isFinite(n)
    ? '–'
    : n.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function Card({ title, children, tone }: { title?: string; children: ReactNode; tone?: 'hero' }) {
  return (
    <section className={tone === 'hero' ? 'card hero' : 'card'}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

export function Meter({ label, value, target, unit }: { label: string; value: number; target: number; unit: string }) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  return (
    <div className="meter">
      <div className="meter-label">
        <span>{label}</span>
        <span>
          {fmt(value)} / {fmt(target)} {unit}
        </span>
      </div>
      <div className="meter-track" role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <i className={pct >= 95 ? 'done' : ''} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <span className="muted">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="muted empty">{children}</p>;
}

/** Hinweis, solange eine Funktion noch nicht gebaut ist. */
export function Upcoming({ children }: { children: ReactNode }) {
  return <p className="upcoming">{children}</p>;
}
