# Finanzen – persönliche Finanz-App (PWA)

Mobile-first Web-App im Dark/Neon-Look: Ausgaben in 2–3 Taps erfassen, Budgets und Sparziele kontrollieren, Vermögen aufbauen.
Reines HTML/CSS/JavaScript – **kein Build-Schritt**, keine Abhängigkeiten.

## Starten

```bash
cd finanz-app
python3 -m http.server 8080
# → http://localhost:8080
```

Für die Nutzung auf dem Handy muss die App über **HTTPS** erreichbar sein (nötig für «Zum Homescreen» + Offline-Modus). Der Ordner `finanz-app/` ist eine statische Seite und lässt sich kostenlos hosten, z. B. mit GitHub Pages, Netlify, Cloudflare Pages oder Vercel (Ordner `finanz-app` als Root).

**Installieren:** iPhone → Safari → Teilen → «Zum Home-Bildschirm». Android → Chrome → Menü → «App installieren».

## Daten & Sync

* Die Daten liegen sofort lokal im Gerät (schnell, funktioniert offline).
* **Backup:** Einstellungen ⚙︎ → «Backup (JSON)», «Umsätze (CSV)»; Wiederherstellen über «Backup wiederherstellen».
* **Sync Handy ↔ PC (optional, gratis):** Die App speichert den Datenstand in deinem eigenen [Supabase](https://supabase.com)-Projekt. Es gewinnt jeweils der neuere Stand (Last-Write-Wins), pro Konto ist eine Zeile gespeichert, abgesichert durch Row-Level-Security.

  1. Kostenloses Supabase-Projekt anlegen.
  2. Im SQL-Editor ausführen:

     ```sql
     create table if not exists snapshots (
       user_id uuid primary key references auth.users on delete cascade,
       data jsonb not null,
       updated_at timestamptz not null default now()
     );
     alter table snapshots enable row level security;
     create policy "own row" on snapshots for all
       using (auth.uid() = user_id) with check (auth.uid() = user_id);
     ```
  3. Unter *Project Settings → API* die **Project URL** und den **anon public key** kopieren.
  4. In der App: ⚙︎ → «Sync» → URL, Key, E-Mail, Passwort eingeben → «Registrieren» (ggf. E-Mail bestätigen) → «Anmelden».
  5. Auf dem zweiten Gerät dieselben Daten eingeben und «Anmelden» – der Stand wird geladen.

  Der anon-Key ist öffentlich vorgesehen; geschützt sind die Daten durch Login + Row-Level-Security. Die Sync-Punkt-Anzeige oben rechts: grün = synchron, gelb = wartet, rot = Fehler, grau = aus.

## Funktionen

| Bereich | Inhalt |
|---|---|
| Eintragen | «+»-Button, Zahlentastatur → Kategorie antippen → fertig; Notiz/Datum/Konto optional; zuletzt benutzte Kategorien zuerst; Löschen mit «Rückgängig» |
| Kategorien | 10 Ausgaben- + 3 Einnahmenkategorien, eigene mit Icon/Farbe (Einstellungen) |
| Wiederkehrend | Lohn/Abos einmal erfassen, werden monatlich automatisch gebucht; «Fixkosten pro Monat» und «frei verfügbar» |
| CSV-Import | UBS, Revolut, Neon, Yuh, andere; Spaltenzuordnung wird pro Bank gespeichert; Kategorie-Vorschläge lernen aus Korrekturen; Duplikaterkennung |
| Übersicht | Kontostand, Einnahmen vs. Ausgaben, Donut, 6/12-Monats-Verlauf, Sparquote, Streak, Tipps |
| Budget | Limit pro Kategorie, grün → gelb (ab 80 %) → rot, «pro Tag übrig» |
| Ziele | Fortschrittsring, benötigter Monatsbetrag, Einzahlungen, Meilenstein-Meldungen |
| Vermögen | Portfolio (Sparkonto, 3a, ETF, Krypto), Zinseszins-Rechner, Sparquote-Verlauf, Spar-Tipps, Lernkarten |

**Sparquote** = (Einnahmen − Ausgaben ohne «Sparen / Investieren») ÷ Einnahmen. Einzahlungen auf Sparziele werden als Ausgabe in der Kategorie «Sparen / Investieren» gebucht und zählen daher als gespart.

> Die Lernkarten und Rechenbeispiele sind **keine Anlageberatung**.

## Dateien

```
index.html  styles.css  manifest.webmanifest  sw.js
js/core.js      Daten, Berechnungen, Spar-Tipps, Cloud-Sync
js/ui.js        Sheets, Toasts, Zähl-Animation, SVG-Diagramme
js/views.js     die 5 Tabs
js/flows.js     Eintragen, Budget, Ziele, Anlagen, Einstellungen, Onboarding
js/importer.js  CSV-Import
js/main.js      Start & Navigation
```

Nach Änderungen an Dateien in `sw.js` die Konstante `CACHE` (z. B. `finanz-v2`) erhöhen, damit installierte Apps das Update laden.
