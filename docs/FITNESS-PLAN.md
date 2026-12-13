# Fitness-Bereich: Plan

Neuer Tab „Training“: Übungsbibliothek (deutsche Beschreibung + Animation), Trainingspläne, Satz-Tracking, Muskel-Level.

## Entscheidungen
- **Übungsdaten und Bilder:** free-exercise-db (Daten gemeinfrei; die **Bilder haben laut Projekt ungeklärte Urheberrechte** – bewusst nur für die private Nutzung gewählt). Bilder werden über jsDelivr geladen (fester Stand), nicht ins Projekt kopiert, und per Service Worker für offline gemerkt. Die Quelle ist in `src/lib/exercises.ts` gekapselt (`imageUrl`), damit sie sich austauschen lässt (Alternative: wger, CC-BY-SA, nur ~250 Übungen mit Bild/Video).
- **Animation:** Start- und Endfoto blenden ineinander; bei „Bewegung reduzieren“ steht das Bild still.
- **Eigene Animationen statt Fotos (für die Studio-Geräte):** Der Studio hat nur Matrix-Geräte, die Übungen werden auf die Geräte abgestimmt (Gerätenummer am Eintrag, z. B. MG-PL71). Die Erklärung ist eine selbst gebaute Strichfigur-Animation (`ExerciseFigure`, `exerciseScenes.tsx`): eine Pose ist wenige Zahlen, die Figur wird je Bild berechnet. Fotos aus free-exercise-db bleiben für Übungen ohne eigene Szene.
- **Pläne bearbeiten:** Übungen aus der Bibliothek hinzufügen, entfernen und umsortieren (Phase 2).
- **Katalog:** klein und von Hand gepflegt (`src/data/exercises.de.json`, Helfer: `scripts/exercises.mjs`). Der Nutzer nennt seine Übungen (Studio-Training); keine Komplett-Übersetzung.
- **Tab-Leiste:** sechs Tabs.
- **Kalorienziel:** Training wird nicht zusätzlich aufgerechnet (das Aktivitätslevel im Profil enthält es schon).

## Muskel-Level
- Jeder abgeschlossene Satz bringt XP: `10 + Gewicht × Wdh. / 20`.
- Hauptmuskel(n) bekommen die vollen XP (bei mehreren geteilt), Helfermuskeln 40 %.
- Levelkurve: Gesamt-XP für Level n = `60 × (n-1)^1,6`.
- Umsetzung der reinen Rechenlogik: `src/lib/muscleLevels.ts` (getestet). XP-Speicherung folgt aus den Sätzen (Summe je Muskel, kein eigener Zähler, damit Löschen/Korrigieren stimmt).
- Oberfläche: Muskel-Übersicht mit Level-Balken; nach einem Training Animation „+XP“ und Level-Up.

## Phasen (je ein PR)
1. ✅ Tab, Übungsbibliothek, Animation, Katalog-Werkzeug, XP-Rechenlogik.
2. Pläne (Tage, Übungen, Sätze × Wdh., Pause), Vorlagen, eigene Übungen. Neue Tabellen (DB-Version 2), Sync, Backup/Import (`userTables`, `sanitize.ts`) und Browser-Tests dazu.
3. Training durchführen: Sätze speichern (sofort), „letztes Mal“, Pausentimer (Zeitstempel), Zusammenfassung, Verlauf, Bestwerte.
4. Muskel-Level-Oberfläche mit Animationen, Fortschrittsdiagramme, Karte auf „Heute“.

## Offene Punkte
- Ob Dexie Cloud neue Tabellen selbst annimmt, ist ungeprüft (kein Zugriff auf den Cloud-Schlüssel). Im Zweifel einmaliger Befehl durch den Nutzer.
- iOS: kein zuverlässiges Signal bei gesperrtem Bildschirm; Wake Lock nur soweit möglich.
