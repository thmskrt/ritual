# Ritual

Ein Habit-Tracker mit Statuskarte. Wer seine Rituale Tag für Tag hält, steigt auf:
von der matten Graphit-Karte bis zur gold gravierten Onyx-Karte nach einem Jahr
ohne Unterbrechung. Jedes Ritual sammelt zusätzlich eigene Stufen und hat seine eigene Karte.

Reines HTML/CSS/JavaScript, kein Build-Schritt. Einzige Abhängigkeit ist das Freistellen von
Produktbildern (`vendor/cutout`), das erst geladen wird, wenn jemand ein Bild hinzufügt. Alle Daten
bleiben im Browser (localStorage). Installierbar als App (PWA) und offline nutzbar.

## Stufen

| Stufe        | Serie     | Farbe            | Karte                                          |
| ------------ | --------- | ---------------- | ---------------------------------------------- |
| Graphit      | Start     | Graphit          | matt, Gravur nur blind geprägt                 |
| Saphir       | 7 Tage    | Nachtblau        | Silbergravur, erster Guilloche-Ring            |
| Turmalin     | 14 Tage   | Petrol           | gebürstet, zweiter Ring                        |
| Platin       | 1 Monat   | Titan            | Titan, Rahmenlinie, dritter Ring               |
| Rubin        | 3 Monate  | Bordeaux         | Roségold-Gravur, vierter Ring                  |
| Smaragd      | 6 Monate  | Smaragd          | Champagner-Gold, Doppelrahmen, Goldchip        |
| Onyx         | 1 Jahr    | Schwarz und Gold | schwarzer Lack, volle Goldrosette (Maximum)    |

Jede Farbe ist nur ein Hauch: ein dunkler Lack, in dem der Ton erst im Licht sichtbar wird.
Die Akzentfarbe der gesamten Oberfläche und ein leichter Schein am oberen Rand folgen der
Stufe Ihrer Karte: Farbe wird verdient.

## Regeln

- **Karte:** zählt Tage, an denen *alle* Rituale erfüllt wurden, die an diesem Tag schon existierten.
- **Rituale:** zählen jeweils ihre eigene Serie und erreichen dieselben Stufen.
- **Mengen:** Ein Ritual ist entweder einmal abgehakt erledigt oder dann, wenn eine Tagesmenge
  erreicht ist (z. B. 2 L Wasser, ein Tipp = 0,3 L). Jeder Tipp auf den Knopf fügt die eingestellte
  Menge hinzu: Der Knopf springt mit Schwung zurück, eine Lichtwelle verlässt ihn, die
  hinzugefügte Menge steigt auf (schnelle Tipps summieren sich), der Ring wird angeschlagen und
  schwingt über das Ziel hinaus nach, und ein Ton steigt mit dem Füllstand. Auf der Seite des Rituals lässt sich der Tag mit −/+
  korrigieren. Nachtragen füllt gestern bis zum Ziel. Ein geändertes Ziel gilt für heute und
  gestern; frühere Tage bleiben, wie sie waren.
- **Listen:** Ein Ritual kann aus mehreren Dingen bestehen, die nacheinander dran sind (z. B.
  Supplements). Erledigt ist es, wenn alle genommen sind. Nachtragen füllt gestern ganz.
- **Symbole:** 36 Symbole zur Auswahl, Vorlagen bringen Symbol und Menge mit. Ohne eigene Wahl
  wird das Symbol aus dem Namen erraten.
- **Nachtragen:** Ein vergessener Tag kann am Folgetag bis Mitternacht abgehakt werden.
  Bis dahin wird die Serie gehalten und als gefährdet markiert. Ältere Tage sind endgültig.
- Solange gestern offen ist, zählt der heutige Haken erst, wenn gestern nachgetragen ist.
  So kann eine Lücke nie zu einer Stufe führen.
- Jede Aufwertung wird einmal gefeiert. Bricht eine Serie, gibt es die Zeremonie beim
  erneuten Erreichen wieder.

## Produktseiten

Ein Tipp auf ein Ritual öffnet seine Seite mit dem Produkt groß im Bild; Karte, Serie und
Logbuch stehen darunter.

- **Liste:** ein Produkt nach dem anderen. „Genommen“ setzt ein Siegel darauf und holt das
  nächste. Die kleine Reihe darunter zeigt alle und führt zu jedem zurück.
- **Wasser:** eine 1,5-L-Flasche leert sich mit jeder Menge, daneben sammeln sich die Gläser.
  Ist sie leer und das Ziel noch offen, kommt die nächste.
- **Training, Miswak:** eigene Aufnahmen. Alles andere zeigt eine unbeschriftete Packung mit
  dem Namen auf dem Etikett oder das Symbol, bis ein eigenes Bild da ist.

**Eigene Bilder:** „Bild suchen“ öffnet die Google-Bildersuche im Browser. Das Bild kommt über
Kopieren und Einfügen oder aus den Fotos zurück. Der Hintergrund wird auf dem Gerät entfernt:
ein kleines Netz (U²-Net) findet das Produkt, `js/matte.js` zieht die Kante. Das Bild verlässt
das Gerät nicht, liegt in IndexedDB und reist im Export mit.

Die Aufnahmen in `img/` sind mit Blender gerendert und zeigen keine Marken.

## Streak zurücksetzen

In den Einstellungen setzt „Streak zurücksetzen“ (zweimal tippen) die Tage in Folge auf der
Karte und bei allen Ritualen auf null und löscht alle erledigten Tage. Die Rituale selbst bleiben.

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
installierte Apps die neue Fassung laden. Ändert sich etwas in `vendor/cutout`, zusätzlich
`CUTOUT`.

## Aufbau

```
index.html          Gerüst, Dialoge, Onboarding, Zeremonie
css/app.css         Gestaltung
css/fonts.css       Archivo, lokal eingebunden (SIL OFL)
js/main.js          Ansicht, Interaktion, Zeremonien
js/card.js          Karte: Guilloche-Rosette, Metall, Vorder- und Rückseite, Bewegung
js/streak.js        Serienlogik inkl. Nachtragen
js/tiers.js         Stufen, Farbpalette und Kartenmaterialien
js/emblem.js        Rangzeichen je Stufe: Karte im Kleinen (SVG)
js/stage.js         Produktseite: Bühne, Liste, Flasche und Gläser
js/products.js      Welches Produkt zu welchem Ritual gehört, Füllstände
js/items.js         Listen: Reihenfolge, genommen, nächstes
js/pictures.js      Eigene Bilder in IndexedDB, Export und Import
js/cutout.js        Bild einlesen und freistellen (Worker: js/cutout-worker.js, js/matte.js)
img/                Gerenderte Produkte
vendor/cutout/      ONNX Runtime Web (MIT) und U²-Net small (Apache 2.0)
js/icons.js         Symbole der Rituale und Erraten aus dem Namen
js/dates.js         Kalendertage ohne Sommerzeit-Fehler
js/sound.js         Klang (WebAudio, synthetisiert) und Haptik
js/store.js         Speichern, Import, Export
js/odometer.js      Rollende Ziffern
js/spring.js        Federphysik für alle Bewegungen
sw.js               Offline-Cache
```

## Gestaltung

**App-Icon** (`icons/icon.svg`, daraus die PNGs): ein „R“ aus einer einzigen Linie in
Chrom, den Stamm hinauf, um den Bogen und das Bein hinab, wo sie in einem Lichtpunkt
endet, wie der Kopf des Rings um ein Siegel. Schwarz, monochrom, ein Horizont im Metall.

Bewusst vermieden wurden die typischen Merkmale generierter Oberflächen: Inter, Roboto,
Space Grotesk und Fraunces; violette Verläufe und Verlaufstext; Glassmorphism und
Leuchteffekte; Emoji als Icons; Raster aus gleichförmigen Kärtchen; zentrierte
Hero-Blöcke; Einblenden von unten auf jedem Element; Floskeln wie „Unlock“ oder „Empower“.

Stattdessen: genau zwei Schriften. Archivo in breitem Schnitt für gravierte Versalien,
dazu die Systemschrift von Apple (SF Pro) für Anrede, Zahlen und Text; auf Geräten ohne
SF Pro übernimmt Archivo in normaler Breite. Überschriften stehen durchweg in der
breiten Archivo. Außerdem Haarlinien statt Kästen, gefüllte Pillen statt umrandeter
Knöpfe,
eine echte Guilloche-Gravur, die mit
jeder Stufe um einen Ring wächst, eine eigene Farbe je Stufe und ein Ton wie an der
Rezeption eines guten Hotels.

## Rückmeldung

Jede Handlung bekommt eine körperliche Antwort, ohne Konfetti oder Emoji: Metall,
Prägung, Mechanik und weißes Licht.

- **Abhaken:** Das Siegel wird eingedrückt, die Zeile färbt sich kurz in der Farbe der
  Stufe und die Serie rollt weiter. Jedes weitere Ritual des Tages klingt einen Ton höher.
- **Der Tag zählt:** Ab fünf erledigten Ritualen (bei weniger: allen) hebt sich die Karte,
  neigt sich dem Licht zu und legt sich zurück. Sind alle erledigt, schwillt zusätzlich vom Rand des Bildschirms einmal Licht in der Farbe der Karte herein und ebbt ab. Ist sie gerade nicht zu sehen, meldet die Leiste oben den Tag.
- **Stufenleiste:** Unter der Karte, in einer Zeile: als ein Satz, was noch fehlt
  („5 Tage bis Turmalin“), und eine schmale Leiste aus Tagen (auf langen Strecken aus
  Wochen), die von der Farbe der eigenen Karte in die der nächsten übergeht. Ihr erstes,
  längeres Segment ist die Stufe, die man schon hält, und leuchtet von Anfang an.
- **Zwei Sektionen:** Karte mit Rang und das Heute mit den Ritualen liegen je auf einer
  flachen, etwas helleren Fläche auf dem schwarzen Grund, deren Ecken konzentrisch zur
  Karte laufen. Alles Lesbare beginnt auf einer gemeinsamen Achse (`--axis`). „Ritual hinzufügen“ steht in der
  Schrift des Logos, mit einem runden weißen Plus in der Spalte der Siegel; „Alle Stufen“
  ist ein schmaler rechteckiger Rahmen. Die Begrüßung blendet weich ein.
- **Klang:** leichte Blobs statt Glocken: ein reiner Sinuston, der wie eine Blase in
  seinen Ton hinaufgleitet und nach einem Atemzug weg ist, kein Rauschen, nichts Spitzes.
  Jedes Ritual des Tages eine Stufe höher auf einer pentatonischen Leiter; Mengen-Tipps
  steigen mit dem Füllstand, Rückgängig gleitet nach unten, ein vollzähliger Tag ist eine
  kleine Kaskade über einem leisen Grundton.
- **Erledigt:** Licht gibt es nur für Geschafftes. Ein erledigtes Ritual behält ein weiches
  Licht vom Siegel her, sein Band hellt auf, das Siegel glüht in der Farbe der Stufe.
- **Rituale:** Jedes Ritual liegt auf einem flachen Band in der Farbe der Karte seiner
  eigenen Stufe, alle gleich hoch. Links das Heute: Symbol, Name, die letzten sieben Tage
  als Striche, die Menge. Rechts die Serie und darunter der Rang, den sie erreicht hat. Ein
  Tipp irgendwo auf das Band öffnet das Ritual.
- **Rangzeichen:** Jede Stufe zeigt sich wie bei einer Kreditkarte als die Karte selbst,
  im Kleinen: Lack in ihrer Farbe, Chip in ihrem Metall, ein Medaillon mit einem Ring je
  Rang, ab Platin ein feiner Rahmen. Es steht neben der nächsten Stufe,
  in der Statusleiter und auf der Seite eines Rituals.
- **Statusstufen:** Oben die eigene Karte, darunter jede Stufe als Band in ihrer Farbe
  mit Abzeichen, Rang, Name und Stand. Ein Tipp auf eine Stufe zeigt deren Karte.
- **Spannung:** Ist gestern noch offen, steht unter der Karte „Gestern offen“ in Kupfer
  mit einem Countdown bis Mitternacht, und jedes betroffene Ritual bekommt einen Knopf
  zum Nachtragen. Rückt die nächste Stufe auf drei Tage heran, nimmt die Zeile ihre Farbe an.
- **Updates:** Beim Start und bei jeder Rückkehr sucht die App nach einer neuen Version,
  holt sie am Zwischenspeicher vorbei und zeigt sie, sobald kein Blatt offen ist.
- **App-Gefühl:** Blätter lassen sich nach unten wegwischen, Zahlen zählen hoch, und auf
  dem Telefon folgt der Glanz der Karte der Neigung des Geräts (auf dem iPhone nach einem
  Tipp auf die Karte und einer Freigabe).
- **Haptik auf dem iPhone:** Safari kennt keine Vibration. Seit iOS 18 löst ein
  verborgener Systemschalter die Haptik aus; andere Telefone vibrieren direkt.

## Physik, Glas und Metall

Bewegung folgt den Grundsätzen flüssiger Oberflächen, wie Apple sie beschreibt: Sie
antwortet sofort auf den Finger, lässt sich jederzeit unterbrechen, nimmt die
Geschwindigkeit in die nächste Bewegung mit und kommt ohne Getue zur Ruhe. Häufige
Handlungen bewegen wenig; nur seltene Ereignisse bewegen viel.

Jede Bewegung ist eine Feder (`js/spring.js`), und jeder Wert, der Bewegung oder Optik
bestimmt, ist ein Bruchteil von π:

| Wert | π | Wofür |
|---|---|---|
| Ansprechzeit | π/6 s, π/4 s, π/3 s | unter dem Finger, die meisten Dinge, Ankünfte |
| Nachfedern | 0 oder 1/π² | ruhig, mit einer Spur Gewicht |
| Raster | π·4 px | Abstände |
| Radien | π px, 2π px, 4π px | Ecken |
| Deckkraft | 1/π, 1/π², 1/π³ | ruhige Ebenen, Haarlinien |
| Schrift | 13 px · (√(π/2))ⁿ | Größenstufen |

- **Die Karte:** poliertes Metall, spiegelnd wie Chrom: oben heller Himmel, ein
  scharfer Horizont, darunter dunkler Grund, sonst nichts. Der Horizont gleitet beim
  Neigen und beim Scrollen schneller über die Karte, als sie sich dreht. Jede Stufe färbt den Spiegel in
  ihrem Metall: bläulich bei Saphir, rötlich bei Rubin, golden bei Onyx. Schrift und
  Gravur sind scharf aufgedruckt.
- **Bewegen:** Die Karte lässt sich greifen und neigen, höchstens um 15°; zur Grenze
  hin gibt sie nach wie ein Gummiband. Losgelassen schwingt sie mit dem Schwung des
  Fingers zurück. Unberührt liegt sie still und kostet keine Rechenzeit.
- **Aufstieg:** Der Rand der alten Karte lädt sich auf, dann dreht sie sich dem Licht
  zu. Im Moment, in dem sie es fängt, ist sie die neue Karte, und ihre Farbe füllt
  den Raum. Darunter füllt sich das neue Segment der Stufenleiste.

## Bilanz

Ein Tipp auf die Woche unter „Heute“ öffnet den Kalender: ein Ring pro Tag, so weit
geschlossen, wie die Rituale dieses Tages gehalten wurden; ein voller Kreis für
einen vollzähligen Tag. Darüber stehen die vollzähligen Tage des Monats, die Quote
und die aktuelle Serie.

Unter „Heute“ steht die laufende Woche als sieben Ringe nach demselben Prinzip; der
Ring von heute zeigt den Fortschritt des Tages. Nur Licht, keine Farbe: ein vollzähliger
Tag wird zur weißen Scheibe mit schwarzer Zahl, heute trägt die hellere Spur.

Wer „Bewegung reduzieren“ eingestellt hat, bekommt alle Rückmeldungen ohne Bewegung.
