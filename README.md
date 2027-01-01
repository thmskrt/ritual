# Ritual

Ein Habit-Tracker als installierbare Web-App: was heute fertig sein soll, untereinander, mit den eigenen Produkten im Bild. Ohne Konto, ohne Server, ohne Build-Schritt.

Live: https://thmskrt.github.io/ritual/

## Was sie kann

- **Heute**: alle Aufgaben des Tages mit einem Ring, der sich füllt und zum Haken schließt. Wochenziele (z. B. Training 4 ×) stehen darunter.
- **Listen** wie Supplements: das Nächste steht groß oben, mit Menge (2000 I.E., 5 g, 1 Kapsel). Ist es genommen, rückt das folgende nach.
- **Mengen** wie Wasser: ein Tipp pro Glas. Das eigene Bild füllt sich von Grau zu Farbe, ohne Bild füllt sich die Seite.
- **Essen**: Protein und Kalorien. Eigene Lebensmittel mit einem Tipp, alles andere über die Suche mit ausgefüllten Nährwerten, oder selbst eingetragen.
- **Foto-KI** (freiwillig): ein Foto vom Teller, geschätzt von einem Modell bei Anthropic. Braucht einen eigenen API-Schlüssel, der nur auf dem Gerät liegt und nicht in Sicherungen landet.
- **Bilder**: in der App „Auf Google suchen“, Bild kopieren, einfügen. Der Hintergrund wird auf dem Gerät entfernt.
- **Verlauf**: jeder Tag als Ring. Gestern lässt sich noch nachtragen.

## Entwickeln

```bash
npm start   # http://localhost:4173
npm test
```

Auf `localhost` läuft der Service Worker nur mit `?sw` in der Adresse. Bei jeder Veröffentlichung `VERSION` in `sw.js` und `js/version.js` erhöhen und neue Dateien in `SHELL` eintragen; ändert sich `vendor/cutout/`, auch den Namen `CUTOUT`.

Die Seite wird aus dem Branch `gh-pages` veröffentlicht.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `js/main.js` | Start, Tabs, erster Besuch, Tageswechsel, Updates |
| `js/state.js`, `js/store.js`, `js/migrate.js` | Zustand, Speichern und Prüfen, einmalige Übernahme älterer Daten |
| `js/days.js`, `js/items.js`, `js/foods.js` | Regeln für Tage und Wochen, Listen, Lebensmittel (ohne Oberfläche, mit Tests) |
| `js/today.js`, `js/task.js`, `js/food-page.js`, `js/history.js` | die Seiten |
| `js/edit.js`, `js/picture-sheet.js`, `js/settings.js` | Bearbeiten, Bild suchen und einfügen, Einstellungen |
| `js/keyboard.js`, `js/digits.js` | Textfelder: das Blatt steht auf der Tastatur, Zahlen haben eigene Tasten |
| `js/ui.js`, `js/view.js`, `js/spring.js`, `js/sound.js` | Ringe, Balken, Füllstände, Seiten, Blätter, Gesten, Federn, Töne |
| `js/food-ai.js`, `js/photo-sheet.js` | Essen vom Foto schätzen, Schlüssel |
| `js/cutout.js`, `js/cutout-worker.js`, `js/matte.js`, `js/pictures.js` | Freistellen und Ablage der Bilder (IndexedDB) |

## Freistellen

Ein kleines Netz (U²-Net p, 5 MB) schätzt, wo das Produkt ist. Die Kante zieht `js/matte.js` aus dem Bild selbst: Bei Shop-Bildern auf einfarbigem Grund wird der Grund vom Rand her entfernt, Schatten und Spiegelungen eingeschlossen, und der Saum entfärbt. Nur bei unruhigem Hintergrund wird das große Netz (Silueta, 44 MB) geladen. Alles läuft in einem Worker auf dem Gerät.

## Daten

Alles liegt im Browser (`localStorage`, `IndexedDB`) und lässt sich in den Einstellungen sichern und laden. Die Produktsuche schickt nur das Suchwort an [Open Food Facts](https://openfoodfacts.org), die Foto-KI das verkleinerte Foto an Anthropic.

## Lizenzen Dritter

- Nährwerte aus der Produktsuche: Open Food Facts, [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)
- Schrift Nunito: SIL Open Font License (`fonts/LICENSE-nunito.txt`); auf Apple-Geräten wird SF Pro Rounded des Systems genutzt
- Anthropic SDK 1.25.0, gebündelt mit `esbuild --bundle --format=esm --minify --target=safari16`: Apache 2.0 (`vendor/anthropic/`)
- onnxruntime-web: MIT, U²-Net und Silueta: Apache 2.0 (`vendor/cutout/`)
