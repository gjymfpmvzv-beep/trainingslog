# Trainingslog

Persönliche Trainings- und Ernährungs-App als PWA. Läuft offline, alle Daten bleiben auf dem Gerät (IndexedDB). Keine Tracker, keine Werbung, keine Konten.

## Stand

| Phase | Inhalt | Status |
|---|---|---|
| 1 | Grundgerüst, Navigation, Datenmodell, Import/Export, Tests, CI | ✅ |
| 2 | Workout-Logging, Pausen-Timer, Übungsbibliothek, Progression, Plate-Rechner, Plan-Editor | ✅ |
| 2.5 | Feedback nach dem Training (Pump, Muskelkater, Belastung) passt Sätze pro Muskelgruppe an; Progression „Wiederholungen zuerst“ oder „Gewicht zuerst“ | ✅ |
| 3 | Ernährung: Suche und Barcode-Scan (Open Food Facts), Favoriten, eigene Lebensmittel, Rezepte mit Foto, Häufig-Liste, Vortag kopieren, Schnelleintrag | ✅ |
| 4 | Fortschritt: Körpergrafik, Sätze pro Muskelgruppe, Muskelverteilung, Hauptübungen mit Kraftverlauf, Monatsbericht, Kalender mit Wochen-Serie, Messungen, Fortschrittsfotos, Übungsbibliothek mit Filtern | ✅ |
| 5 | Wochen-Check-in mit Verbrauchsschätzung aus Gewichtstrend und Essen, Profil und Ziel, Erinnerungen über den iPhone-Kalender, Tageshinweise | ✅ |
| 6 | Einrichtung beim ersten Start, Tab-Icons, Sicherungs-Erinnerung, CSV-Export, Feinschliff | ✅ |
| 7 | KI-Kamera: Körper-Check und Formanalyse mit Skelett-Overlay (MediaPipe, läuft auf dem Gerät), Defizite aus dem Training, Essensfoto per Gemini (freiwillig, eigener Schlüssel) mit persönlichem Korrekturfaktor | ✅ |

## Technik

- React 18, TypeScript (strict), Vite 6
- Dexie (IndexedDB) für lokale Daten
- vite-plugin-pwa für Offline und Installation
- Vitest für die Berechnungen (1RM, Makros, Gewichtstrend, Wochenrückblick, Import)
- GitHub Actions: Lint, Tests, Build, Deploy auf GitHub Pages

Alle Quellen liegen flach in `src/`. Im Repo dürfen sie auch flach im Hauptordner liegen: der Workflow sortiert `.ts/.tsx/.css` nach `src/` und Bilder nach `public/`, bevor er baut. So reicht es, geänderte Dateien einfach hochzuladen.

- Logik ohne UI: `types`, `dates`, `plan`, `calc`, `workout`, `importParser` (+ Tests)
- Daten: `db` (Dexie), `exerciseLibrary` (free-exercise-db), `restTimer`, `toast`
- Oberfläche: `App`, `*Screen`, `PlanEditor`, `ExerciseSheets`, `Modal`, `components`, `WeightChart`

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

## Übungsbibliothek

Bilder und Anleitungen stammen aus [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Public Domain). Sie werden beim ersten Öffnen geladen und danach offline zwischengespeichert. Namen und Anleitungen sind englisch.

## Lizenz

MIT

## Lebensmitteldaten

Der Rezeptkatalog mit Fotos stammt von [TheMealDB](https://www.themealdb.com) (kostenloser Zugang für private Projekte, Quelle wird in der App genannt). Titel, Zutaten und Schritte sind ins Deutsche übersetzt; Nährwerte sind aus den Zutaten mit [USDA FoodData Central](https://fdc.nal.usda.gov) (gemeinfrei) berechnet. Die Fotos werden direkt von TheMealDB geladen und nicht in diesem Repo gespeichert.

Bewegungsschleifen der Übungen (Ordner `uebungen/`) stammen aus freien Videos von [Pexels](https://www.pexels.com/license/) (kommerzielle Nutzung und Bearbeitung erlaubt), freigestellt mit [rembg](https://github.com/danielgatis/rembg) (MIT). Liegestütz: Video von Ketut Subiyanto.

Icons stammen von [Lucide](https://lucide.dev) (ISC-Lizenz, Lizenztext in `LICENSE-lucide.txt`).

Lebensmittel und Barcodes kommen aus [Open Food Facts](https://world.openfoodfacts.org) und stehen unter der [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/). Die Werte werden von Freiwilligen gepflegt und können fehlerhaft sein. Der Barcode-Scanner nutzt [barcode-detector](https://github.com/Sec-ant/barcode-detector) (MIT, ZXing-C++ als WebAssembly).

## KI-Kamera

- **Körper-Check und Formanalyse** nutzen [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) (Apache-2.0). Programm und Modell werden einmalig geladen; Fotos und Videos werden auf dem Gerät ausgewertet und nicht gespeichert oder hochgeladen. Die Werte sind Schätzungen und ersetzen keine Trainer- oder ärztliche Beurteilung.
- **Essensfoto** ist freiwillig und braucht einen eigenen Gemini-Schlüssel. Das Foto wird dabei an Google gesendet; im kostenlosen Tarif darf Google die Daten zur Produktverbesserung nutzen. Der Schlüssel bleibt auf dem Gerät und ist nicht im Export.
