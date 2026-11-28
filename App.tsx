import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db, ensureTemplates, getSettings } from './db';
import { Onboarding } from './Onboarding';
import { NutritionScreen } from './NutritionScreen';
import { PlanEditor } from './PlanEditor';
import { DiscoverScreen } from './DiscoverScreen';
import { ProgressScreen } from './ProgressScreen';
import { restTimer, useRestTimer } from './restTimer';
import { SettingsScreen } from './SettingsScreen';
import { useToast } from './toast';
import { TrainingScreen } from './TrainingScreen';
import { DEFAULT_SETTINGS } from './types';
import { WeekScreen } from './WeekScreen';
import { formatSeconds } from './workout';

const TABS = [
  { id: 'training', label: 'Training', icon: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12' },
  { id: 'essen', label: 'Ernährung', icon: 'M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 2-2 6 0 8v10' },
  { id: 'fortschritt', label: 'Fortschritt', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { id: 'woche', label: 'Woche', icon: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5' },
  { id: 'einstellungen', label: 'Mehr', icon: 'M5 12h.01M12 12h.01M19 12h.01' },
] as const;
type TabId = (typeof TABS)[number]['id'] | 'plan' | 'entdecken';

const readHash = (): TabId => {
  const h = location.hash.slice(1);
  return h === 'plan' || h === 'entdecken' || TABS.some((t) => t.id === h) ? (h as TabId) : 'training';
};

export default function App() {
  const [tab, setTab] = useState<TabId>(readHash);
  const settings = useLiveQuery(getSettings, [], DEFAULT_SETTINGS);
  const boot = useLiveQuery(async () => ({
    stored: await db.settings.get('main'),
    data: (await db.sets.count()) + (await db.meals.count()),
  }));
  const [forceSetup, setForceSetup] = useState(false);
  const needsSetup = forceSetup || (boot !== undefined && !boot.stored?.onboarded && boot.data === 0);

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

  if (boot === undefined) return null;
  if (needsSetup)
    return (
      <main>
        <Onboarding
          settings={settings}
          onDone={() => {
            setForceSetup(false);
            go('training');
          }}
        />
      </main>
    );

  return (
    <>
      <main>
        {tab === 'training' && <TrainingScreen settings={settings} onEditPlan={() => go('plan')} onDiscover={() => go('entdecken')} />}
        {tab === 'entdecken' && <DiscoverScreen settings={settings} onBack={() => go('training')} />}
        {tab === 'plan' && <PlanEditor settings={settings} onBack={() => go('training')} />}
        {tab === 'essen' && <NutritionScreen settings={settings} />}
        {tab === 'fortschritt' && <ProgressScreen settings={settings} />}
        {tab === 'woche' && <WeekScreen settings={settings} />}
        {tab === 'einstellungen' && (
          <SettingsScreen settings={settings} onEditPlan={() => go('plan')} onRestartSetup={() => setForceSetup(true)} />
        )}
      </main>
      <RestTimerBar />
      <Toast />
      <nav className="tabbar" aria-label="Bereiche">
        {TABS.map((t) => (
          <button
            key={t.id}
            aria-current={tab === t.id || (t.id === 'training' && (tab === 'plan' || tab === 'entdecken')) ? 'page' : undefined}
            onClick={() => go(t.id)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={t.icon} />
            </svg>
            <span>{t.label}</span>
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
