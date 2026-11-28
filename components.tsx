import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';

export const fmt = (n: number | null | undefined, digits = 0): string =>
  n === null || n === undefined || !Number.isFinite(n)
    ? '–'
    : n.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function Card({
  title,
  children,
  tone,
  icon,
  action,
}: {
  title?: string;
  children: ReactNode;
  tone?: 'hero';
  icon?: IconName;
  action?: ReactNode;
}) {
  return (
    <section className={tone === 'hero' ? 'card hero' : 'card'}>
      {title &&
        (icon || action ? (
          <div className="card-head">
            {icon && (
              <span className="card-icon">
                <Icon name={icon} size={20} />
              </span>
            )}
            <h2>{title}</h2>
            {action && <span className="card-action">{action}</span>}
          </div>
        ) : (
          <h2>{title}</h2>
        ))}
      {children}
    </section>
  );
}

/** Leerer Zustand mit Erklärung und optional einer Aktion. */
export function EmptyState({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={28} />
      </span>
      <strong>{title}</strong>
      <p className="muted">{text}</p>
      {action}
    </div>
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
