import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { getSettings } from './db/db';
import { DEFAULT_SETTINGS } from './domain/types';
import { NutritionScreen } from './screens/NutritionScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TrainingScreen } from './screens/TrainingScreen';
import { WeekScreen } from './screens/WeekScreen';

const TABS = [
  { id: 'training', label: 'Training' },
  { id: 'essen', label: 'Ernährung' },
  { id: 'fortschritt', label: 'Fortschritt' },
  { id: 'woche', label: 'Woche' },
  { id: 'einstellungen', label: 'Mehr' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const readHash = (): TabId => {
  const h = location.hash.slice(1);
  return TABS.some((t) => t.id === h) ? (h as TabId) : 'training';
};

export default function App() {
  const [tab, setTab] = useState<TabId>(readHash);
  const settings = useLiveQuery(getSettings, [], DEFAULT_SETTINGS);

  useEffect(() => {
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
        {tab === 'training' && <TrainingScreen settings={settings} />}
        {tab === 'essen' && <NutritionScreen settings={settings} />}
        {tab === 'fortschritt' && <ProgressScreen />}
        {tab === 'woche' && <WeekScreen settings={settings} />}
        {tab === 'einstellungen' && <SettingsScreen settings={settings} />}
      </main>
      <nav className="tabbar" aria-label="Bereiche">
        {TABS.map((t) => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
    </>
  );
}
