# Ritual

Ein Habit-Tracker mit Statuskarte. Wer seine Rituale Tag für Tag hält, steigt auf:
von der matten Guest-Karte bis zur gold gravierten Presidential-Karte nach einem Jahr
ohne Unterbrechung. Jedes Ritual sammelt zusätzlich eigene Stufen und hat seine eigene Karte.

Reines HTML/CSS/JavaScript, keine Abhängigkeiten, kein Build-Schritt. Alle Daten
bleiben im Browser (localStorage). Installierbar als App (PWA) und offline nutzbar.

## Stufen

| Stufe        | Serie     | Farbe            | Karte                                          |
| ------------ | --------- | ---------------- | ---------------------------------------------- |
| Guest        | Start     | Graphit          | matt, Gravur nur blind geprägt                 |
| Reserve      | 7 Tage    | Nachtblau        | Silbergravur, erster Guilloche-Ring            |
| Suite        | 14 Tage   | Petrol           | gebürstet, zweiter Ring                        |
| Penthouse    | 1 Monat   | Titan            | Titan, Rahmenlinie, dritter Ring               |
| Ambassador   | 3 Monate  | Bordeaux         | Roségold-Gravur, vierter Ring                  |
| Sovereign    | 6 Monate  | Smaragd          | Champagner-Gold, Doppelrahmen, Goldchip        |
| Presidential | 1 Jahr    | Schwarz und Gold | schwarzer Lack, volle Goldrosette (Maximum)    |

Jede Farbe ist nur ein Hauch: ein dunkler Lack, in dem der Ton erst im Licht sichtbar wird.
Die Akzentfarbe der gesamten Oberfläche und ein leichter Schein am oberen Rand folgen der
Stufe Ihrer Karte: Farbe wird verdient.

## Regeln

- **Karte:** zählt Tage, an denen *alle* Rituale erfüllt wurden, die an diesem Tag schon existierten.
- **Rituale:** zählen jeweils ihre eigene Serie und erreichen dieselben Stufen.
- **Nachtragen:** Ein vergessener Tag kann am Folgetag bis Mitternacht abgehakt werden.
  Bis dahin wird die Serie gehalten und als gefährdet markiert. Ältere Tage sind endgültig.
- Solange gestern offen ist, zählt der heutige Haken erst, wenn gestern nachgetragen ist.
  So kann eine Lücke nie zu einer Stufe führen.
- Jede Aufwertung wird einmal gefeiert. Bricht eine Serie, gibt es die Zeremonie beim
  erneuten Erreichen wieder.

## Mehrere Personen

Jeder, der den Link öffnet, bekommt seinen eigenen Tracker. Die Daten liegen im Browser
des jeweiligen Geräts: kein Konto, kein Server, niemand sieht die Rituale anderer.
Dafür wird nichts zwischen Geräten abgeglichen. Wer Handy und Laptop nutzt, führt zwei
getrennte Karten; Export und Import in den Einstellungen übertragen den Stand von Hand.
Wer Browserdaten löscht, löscht auch Ritual: vorher exportieren.

Daten der ersten Ritual-Version (Branch `archiv-v1`, Schlüssel `ritual.v1`) werden beim
ersten Start automatisch übernommen und bleiben zusätzlich unverändert liegen.

## Starten

```bash
npm start
```

Dann <http://localhost:4173> öffnen. Ohne npm geht es mit jedem statischen Webserver,
z. B. `python3 -m http.server`.

## Tests

```bash
npm test
```

Die Tests prüfen die Serien- und Stufenlogik (`js/streak.js`, `js/tiers.js`, `js/dates.js`)
mit dem eingebauten Test-Runner von Node.

## Veröffentlichen

Der Ordner ist eine statische Seite. Für GitHub Pages: im Repository unter
*Settings → Pages* den Branch auswählen, fertig. Auf dem iPhone in Safari öffnen und
„Zum Home-Bildschirm“ wählen, dann läuft Ritual als eigene App im Vollbild.

Nach Änderungen an ausgelieferten Dateien `VERSION` in `sw.js` erhöhen, damit
installierte Apps die neue Fassung laden.

## Aufbau

```
index.html          Gerüst, Dialoge, Onboarding, Zeremonie
css/app.css         Gestaltung
css/fonts.css       Archivo, lokal eingebunden (SIL OFL)
js/main.js          Ansicht, Interaktion, Zeremonien
js/card.js          Karte: Guilloche-Rosette, Oberflächen, Neigung mit Lichtreflex
js/streak.js        Serienlogik inkl. Nachtragen
js/tiers.js         Stufen, Farbpalette und Kartenmaterialien
js/dates.js         Kalendertage ohne Sommerzeit-Fehler
js/sound.js         Klang (WebAudio, synthetisiert) und Haptik
js/store.js         Speichern, Import, Export
js/odometer.js      Rollende Ziffern
sw.js               Offline-Cache
```

## Gestaltung

Bewusst vermieden wurden die typischen Merkmale generierter Oberflächen: Inter, Roboto,
Space Grotesk und Fraunces; violette Verläufe und Verlaufstext; Glassmorphism und
Leuchteffekte; Emoji als Icons; Raster aus gleichförmigen Kärtchen; zentrierte
Hero-Blöcke; Einblenden von unten auf jedem Element; Floskeln wie „Unlock“ oder „Empower“.

Stattdessen: genau zwei Schriften. Archivo in breitem Schnitt für gravierte Versalien,
dazu die Systemschrift von Apple (SF Pro) für Anrede, Zahlen und Text; auf Geräten ohne
SF Pro übernimmt Archivo in normaler Breite. Außerdem Haarlinien statt Kästen,
Menükarten-Leitpunkte zwischen Ritual und Serie, eine echte Guilloche-Gravur, die mit
jeder Stufe um einen Ring wächst, eine eigene Farbe je Stufe und ein Ton wie an der
Rezeption eines guten Hotels.
