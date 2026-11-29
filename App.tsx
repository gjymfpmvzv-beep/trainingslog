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
import { TodayScreen } from './TodayScreen';
import { INTRO_VERSION, Intro } from './Intro';
import { Icon, type IconName } from './icons';
import { formatSeconds } from './workout';
import { setDayStartHour } from './dates';

const TABS = [
  { id: 'heute', label: 'Heute', icon: 'home' },
  { id: 'training', label: 'Training', icon: 'dumbbell' },
  { id: 'essen', label: 'Ernährung', icon: 'food' },
  { id: 'fortschritt', label: 'Fortschritt', icon: 'chart' },
  { id: 'profil', label: 'Profil', icon: 'user' },
] as const satisfies readonly { id: string; label: string; icon: IconName }[];
type TabId = (typeof TABS)[number]['id'] | 'plan' | 'entdecken';

/** Alte Adressen (z. B. aus Kalender-Erinnerungen) weiter unterstützen. */
const ALIAS: Record<string, TabId> = { woche: 'heute', einstellungen: 'profil' };

const readHash = (): TabId => {
  const h = location.hash.slice(1);
  if (ALIAS[h]) return ALIAS[h]!;
  return h === 'plan' || h === 'entdecken' || TABS.some((t) => t.id === h) ? (h as TabId) : 'heute';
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

  useEffect(() => restTimer.setSound(settings.timerSound), [settings.timerSound]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);

  // Tagesgrenze für Schicht- und Nachtarbeit (muss vor dem Rendern der Bildschirme gelten).
  setDayStartHour(settings.dayStart ?? 0);

  // Textgröße: vergrößert die ganze Oberfläche gleichmäßig (Web-Apps folgen der iOS-Textgröße nicht).
  useEffect(() => {
    const root = document.documentElement;
    if (settings.textScale && settings.textScale !== 1) root.style.setProperty('zoom', String(settings.textScale));
    else root.style.removeProperty('zoom');
  }, [settings.textScale]);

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
            go('heute');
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
        {tab === 'heute' && <TodayScreen settings={settings} onTraining={() => go('training')} onProfile={() => go('profil')} />}
        {tab === 'profil' && (
          <SettingsScreen settings={settings} onEditPlan={() => go('plan')} onRestartSetup={() => setForceSetup(true)} />
        )}
      </main>
      {boot !== undefined && settings.introSeen !== INTRO_VERSION && <Intro />}
      <RestTimerBar />
      <Toast />
      <nav className={settings.focus && settings.focus !== 'beides' ? 'tabbar four' : 'tabbar'} aria-label="Bereiche">
        {TABS.filter((t) => !(settings.focus === 'training' && t.id === 'essen') && !(settings.focus === 'ernaehrung' && t.id === 'training')).map((t) => (
          <button
            key={t.id}
            aria-current={tab === t.id || (t.id === 'training' && (tab === 'plan' || tab === 'entdecken')) ? 'page' : undefined}
            onClick={() => go(t.id)}
          >
            <Icon name={t.icon} size={24} />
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
