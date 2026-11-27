import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { ensureTemplates, getSettings } from './db';
import { NutritionScreen } from './NutritionScreen';
import { PlanEditor } from './PlanEditor';
import { ProgressScreen } from './ProgressScreen';
import { restTimer, useRestTimer } from './restTimer';
import { SettingsScreen } from './SettingsScreen';
import { useToast } from './toast';
import { TrainingScreen } from './TrainingScreen';
import { DEFAULT_SETTINGS } from './types';
import { WeekScreen } from './WeekScreen';
import { formatSeconds } from './workout';

const TABS = [
  { id: 'training', label: 'Training' },
  { id: 'essen', label: 'Ernährung' },
  { id: 'fortschritt', label: 'Fortschritt' },
  { id: 'woche', label: 'Woche' },
  { id: 'einstellungen', label: 'Mehr' },
] as const;
type TabId = (typeof TABS)[number]['id'] | 'plan';

const readHash = (): TabId => {
  const h = location.hash.slice(1);
  return h === 'plan' || TABS.some((t) => t.id === h) ? (h as TabId) : 'training';
};

export default function App() {
  const [tab, setTab] = useState<TabId>(readHash);
  const settings = useLiveQuery(getSettings, [], DEFAULT_SETTINGS);

  useEffect(() => {
    void ensureTemplates();
    const onHash = () => setTab(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);

  const go = (id: TabId) => {
    history.replaceState(null, '', `#${id}`);
    setTab(id);
    window.scrollTo(0, 0);
  };

  return (
    <>
      <main>
        {tab === 'training' && <TrainingScreen settings={settings} onEditPlan={() => go('plan')} />}
        {tab === 'plan' && <PlanEditor settings={settings} onBack={() => go('training')} />}
        {tab === 'essen' && <NutritionScreen settings={settings} />}
        {tab === 'fortschritt' && <ProgressScreen settings={settings} />}
        {tab === 'woche' && <WeekScreen settings={settings} />}
        {tab === 'einstellungen' && <SettingsScreen settings={settings} onEditPlan={() => go('plan')} />}
      </main>
      <RestTimerBar />
      <Toast />
      <nav className="tabbar" aria-label="Bereiche">
        {TABS.map((t) => (
          <button
            key={t.id}
            aria-current={tab === t.id || (t.id === 'training' && tab === 'plan') ? 'page' : undefined}
            onClick={() => go(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </>
  );
}

/** Pausen-Timer über der Tab-Leiste, solange er läuft. */
function RestTimerBar() {
  const t = useRestTimer();
  if (!t.running) return null;
  const pct = t.total ? (t.remaining / t.total) * 100 : 0;
  return (
    <div className="timer-bar" role="timer" aria-live="off">
      <div className="timer-progress" style={{ width: `${pct}%` }} />
      <div className="timer-content">
        <div>
          <strong className="timer-time">{formatSeconds(t.remaining)}</strong>
          <span className="timer-label">Pause · {t.label}</span>
        </div>
        <div className="timer-actions">
          <button onClick={() => restTimer.add(-15)} aria-label="15 Sekunden weniger">
            −15
          </button>
          <button onClick={() => restTimer.add(15)} aria-label="15 Sekunden mehr">
            +15
          </button>
          <button onClick={() => restTimer.stop()}>Fertig</button>
        </div>
      </div>
    </div>
  );
}

function Toast() {
  const m = useToast();
  return (
    <div className={m ? 'toast on' : 'toast'} role="status" aria-live="polite">
      {m?.text}
    </div>
  );
}
