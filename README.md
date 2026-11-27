# Trainingslog

Persönliche Trainings- und Ernährungs-App als PWA. Läuft offline, alle Daten bleiben auf dem Gerät (IndexedDB). Keine Tracker, keine Werbung, keine Konten.

## Stand

| Phase | Inhalt | Status |
|---|---|---|
| 1 | Grundgerüst, Navigation, Datenmodell, Import/Export, Tests, CI | ✅ |
| 2 | Workout-Logging, Pausen-Timer, Übungsbibliothek, Progression, Plate-Rechner | offen |
| 3 | Ernährung: Suche und Barcode (Open Food Facts), Rezepte, Favoriten | offen |
| 4 | Gewicht und Maße eintragen, Fotos, Diagramme | offen |
| 5 | Wöchentlicher Check-in mit Kalorien-Anpassung, Erinnerungen, Streaks | offen |
| 6 | Onboarding, Feinschliff, Barrierefreiheit | offen |

## Technik

- React 18, TypeScript (strict), Vite 6
- Dexie (IndexedDB) für lokale Daten
- vite-plugin-pwa für Offline und Installation
- Vitest für die Berechnungen (1RM, Makros, Gewichtstrend, Wochenrückblick, Import)
- GitHub Actions: Lint, Tests, Build, Deploy auf GitHub Pages

```
src/
  domain/     reine Logik ohne UI: Typen, Datum, Plan, Berechnungen, Import-Parser (+ Tests)
  db/         Dexie-Datenbank, Import schreiben, Export, Löschen
  screens/    die fünf Bereiche der App
  ui/         gemeinsame Bausteine und Diagramm
```

## Lokal starten

```bash
npm install
npm run dev      # Entwicklungsserver
npm test         # Tests
npm run build    # Produktions-Build nach dist/
```

Nach dem ersten `npm install` die entstandene `package-lock.json` mit committen und im Workflow `npm install` durch `npm ci` ersetzen.

## Veröffentlichen auf GitHub Pages

1. Repository `trainingslog` auf GitHub anlegen und den Code auf `main` pushen.
2. Unter **Settings → Pages → Build and deployment** als Quelle **GitHub Actions** wählen.
3. Der Workflow `CI & Deploy` läuft bei jedem Push. Die App liegt danach unter
   `https://<dein-name>.github.io/trainingslog/`.

Heißt das Repo anders, in `vite.config.ts` die Konstante `base` und in `index.html` die Icon-Pfade anpassen.

## Auf dem iPhone installieren

1. Die Pages-Adresse in **Safari** öffnen.
2. Teilen-Symbol → **Zum Home-Bildschirm**.
3. Die App startet danach im Vollbild und funktioniert offline.

Daten liegen nur auf diesem Gerät. iOS kann Daten von Web-Apps löschen, wenn das Gerät sehr knapp an Speicher ist. Deshalb regelmäßig unter **Mehr → Exportieren** sichern.

## Daten aus der alten Version übernehmen

1. In der alten Web-Seite „Mein Trainingslog“ unter **Woche → Kopieren** (oder „Als Datei laden“) exportieren.
2. In der neuen App unter **Mehr → Daten** den Text einfügen oder die Datei wählen.
3. Sätze und Mahlzeiten der importierten Tage werden ersetzt, nicht verdoppelt. Ein erneuter Import ist also gefahrlos.

## Lizenz

MIT
