# Just Lentz

Tanz-Übungsseite: Tanz aus der Liste wählen (oder eigenes Video), mit der Kamera mittanzen, Bewegungserkennung (MediaPipe Pose) vergleicht live und gibt Punkte. Die Aufnahme (Vorlage und Tänzer nebeneinander) kann geteilt werden.

- `index.html`: die ganze App
- `tanz-hinzufuegen.html`: für Tanzlehrer. Berechnet einmal pro Tanz die Bewegungen aus dem Originalvideo und speichert sie als kleine Datei.
- `taenze/`: ein JSON pro Tanz (Titel, YouTube-ID, Körperpunkte 10× pro Sekunde) und `liste.json` mit allen Tänzen
- `paartanz-test/`: eigene Testseite für zwei Personen (nicht verlinkt, ohne Punkte). Nutzt RTMO-t (MMPose, Apache-2.0) mit ONNX Runtime Web statt MediaPipe, weil MediaPipe bei eng stehenden Paaren die zweite Person verliert. Fußpunkte sind die Knöchel, keine Fersen oder Fußspitzen.
- `paar-spiel/`: Testversion „Zu zweit tanzen“ (nicht verlinkt), siehe unten
- `duell/`: Testversion „Tanz-Duell“ (nicht verlinkt), leitet auf `paar-spiel/` mit einem Linedance weiter, siehe unten
- `party/`: Testversion „Party-Modus“ (nicht verlinkt), leitet auf `index.html?party` weiter, siehe unten
- `mp/`: MediaPipe tasks-vision 1.4.0 (Apache-2.0) und das Pose-Modell (pose_landmarker_lite, als Base64-Text)

## Tänze aus der Liste

Die Vorlage-Videos liegen als „nicht gelistete“ YouTube-Videos (Einbetten erlaubt) und werden über youtube-nocookie.com ohne Bedienelemente eingebettet. Weil der Browser das YouTube-Bild nicht auswerten darf, werden die Körperpunkte vorab mit `tanz-hinzufuegen.html` berechnet. Wertung und Strichfigur folgen der Zeit des YouTube-Players. In der Ergebnis-Aufnahme erscheint die Vorlage nur als Strichfigur, die Musik kommt über das Mikrofon.

Kategorien: `Kindertanz`, `Hip Hop`, `Linedance`, `Paartanz` (andere landen unter „Weitere Tänze“).

Neuer Tanz: Datei aus `tanz-hinzufuegen.html` in `taenze/` legen und in `taenze/liste.json` eintragen:

```json
[{"kategorie": "Paartanz", "titel": "Discofox Grundschritt", "youtube": "VIDEO_ID", "datei": "paartanz-discofox-grundschritt.json"}]
```

Kommt im Video vor oder nach dem Tanz eine Erklärung, stehen in der Tanzdatei `start` und `ende` (Sekunden im Video). Das Spiel beginnt dann bei `start`, hört bei `ende` auf und wertet nur dazwischen. Am besten beginnt `start` etwa 8 Sekunden vor dem ersten Schritt.

Das Ende bestimmt immer das Spiel selbst (`ytOver`): Es hält das Video kurz vor Schluss an, weil YouTube Shorts in Schleife laufen und dann kein Ende melden.

„Vorher ansehen“ bei jedem Tanz zeigt das Video ohne Kamera, Aufnahme und Punkte (Baustein `V`). Die Vorschau beginnt dort, wo die Schritte losgehen (6 Sekunden nach `start`, sonst beim ersten Bild mit Tänzer), und hält das Video wie das Spiel am Ende selbst an.

Im Spiel und in der Vorschau wird das Vorbild so groß wie möglich gezeigt (`ausschnitt`, `placeIn`): Hochkant zoomt das Bild anhand der Körperpunkte auf den Tänzer und folgt ihm, quer füllt es die ganze Höhe.

Serie (`showSerie`): Ab drei Bewegungen hintereinander mit mindestens „Gut“ zeigt das Spiel eine Flamme mit Zähler. Die Punkte steigen dabei bis auf das Doppelte. Die längste Serie im Ergebnis kommt aus der endgültigen Wertung.

Schwierige Stellen üben (Testversion, nur mit `?ueben` hinter der Adresse): Nach dem Tanz sucht `schwacheStellen` bis zu drei Abschnitte mit den wenigsten Punkten (8 Sekunden, bei Schrittwertung 12, weil kürzere Stücke richtig und falsch nicht sicher trennen). Der Baustein `U` spielt eine Stelle mit 4 Sekunden Anlauf in Schleife: erst 50 %, ab drei Sternen 75 %, dann 100 %. Klappt sie im normalen Tempo, kommt die nächste. Es gibt dabei keine Punkte, keine Aufnahme und keinen Eintrag in die Bestenliste. Die Stellen bleiben auf dem Gerät gespeichert (`jl_stellen`). Zum Freischalten für alle: `UEBEN` auf `true` setzen.

Mehrere Personen im Bild (Baustein `WER`): Die Erkennung folgt einer Person und bliebe sonst an der hängen, die sie zuerst sieht, zum Beispiel an einem Zuschauer. Deshalb sucht eine zweite Erkennung einmal pro Sekunde neu im ganzen Bild. Findet sie zweimal hintereinander jemanden, der deutlich besser passt (größer im Bild, eher in der Mitte, Füße zu sehen), wechselt das Spiel dorthin. Ist nur eine Person da, ändert sich an der Wertung nichts.

„Mein Fortschritt“ (`fsRunde`, `fsZeichnen`): Das Spiel merkt sich Runden und Abzeichen nur auf dem Gerät (`localStorage`, in der Mitglieder-App getrennt je Zugang). Verglichen werden nur ganze Runden im normalen Tempo. Langsame oder abgebrochene Runden zählen als Übung. Wer die Wertung ändert, erhöht die Zahl in `WERT`, dann beginnt der Punktevergleich neu, Übungstage und Abzeichen bleiben.

Tanz der Woche (`loadWoche`, nur in der Mitglieder-App): Ein Tanz mit eigener Liste von Montag bis Sonntag. Mitarbeiter legen ihn für diese und die nächste Woche fest, sonst nimmt der Server den nächsten Tanz der Tanzliste. Gezählt werden dieselben Runden wie in der Gesamtliste.

Eigene Videos und das Kamerabild werden nirgends hochgeladen.

## Bewertung

Tänzer und Vorlage werden in Zeitfächer von 0,1 s gemittelt (glättet das Zittern der Erkennung). Pro Sekunde sucht die App einen gemeinsamen Zeitversatz (0,3 s zu früh bis 0,8 s zu spät), bei dem die ganze Sekunde am besten passt. Gewertet werden Haltung der Körperteile (bis 15° Abweichung volle Punkte, ab 50° keine; was sich in der Vorlage gerade bewegt, zählt mehr), gleiche Bewegung in Richtung und Stärke, und Hüpfen, wo die Vorlage ruhig ist. Der Baustein `SC` in `index.html` ist ohne Bildschirm testbar.

## Paartanz: allein einen Part tanzen

Eine Tanzdatei kann statt `f` die Liste `personen` enthalten (`name`, `farbe`, `f`). Dann fragt die App „Welchen Part tanzt du?“, und statt `SC` bewertet der Baustein `SF` nur die Schritte: den Weg durch den Raum (seitlich und näher/weiter weg) und welcher Fuß gerade geht. Verglichen werden etwa 20 Sekunden um jede Stelle, mit einem gemeinsamen Zeitversatz und einer Blickrichtung für das ganze Lied. Der Tänzer darf dabei andersherum stehen als das Paar in der Vorlage, zum Beispiel weil er zum Handy schaut. Während des Tanzens ist die Wertung vorläufig, am Ende werden Punkte und Sterne mit dem ganzen Lied neu gerechnet. Sekunden, in denen die Füße des Tänzers nicht im Bild oder in der Vorlage unklar sind, zählen nicht.

Linedance wird wie der Paartanz nur nach den Schritten bewertet (Baustein `SF`): Weg durch den Raum, richtiger Fuß, Takt. Arme zählen nicht. Ob jemand wie in der Vorlage steht, ihr gegenüber oder gespiegelt tanzt, wird über das ganze Lied erkannt.

## Zu zweit tanzen (Test, `paar-spiel/`)

Zwei Personen tanzen vor einer Kamera zum Paartanz-Video. Während des Tanzens werden nur Bilder gesammelt (10 pro Sekunde, mit der Zeit des YouTube-Players). Danach suchen mehrere Worker (`worker.js`) in jedem Bild beide Personen (`paartanz-test/erkennung/paar.js`), dann wird gewertet. Statt der Kamera geht auch ein geladenes Video, der Anfang wird darin über die Schritte gesucht (`PW.anfang`). Anderer Tanz: `?tanz=paartanz-tango.json`.

- Jeder Part bekommt eigene Punkte mit `SF`. Die Seite lädt `SF` zur Laufzeit aus `index.html` (zwischen den Marken `SCHRITTE START` und `SCHRITTE ENDE`), die Marken müssen also bleiben.
- Wer welchen Part tanzt, ergibt sich aus der besser passenden Zuordnung und lässt sich im Ergebnis tauschen.
- Paarwertung (`wertung.js`): 50 % „Beide richtig“ (pro Sekunde zählt der schwächere von beiden), 25 % „Gleichzeitig“ (Unterschied im Zeitversatz, bis 0,15 s voll, ab 0,6 s null), 25 % „Zueinander“ (Seite und Abstand der beiden zueinander wie in der Vorlage). Gewichte und Grenzen sind vorläufig, es gab noch keine Aufnahme eines echten Paares, das zum Spiel tanzt.

## Tanz-Duell (Test, `duell/`)

Zwei Personen tanzen nebeneinander denselben Linedance, jede bekommt eigene Punkte, am Ende gibt es einen Sieger. Es ist dieselbe Seite wie „Zu zweit tanzen“: Fehlt in der Tanzdatei `personen`, läuft sie als Duell (`DUELL`).

- Wer tanzt und wer ist wer, entscheidet `verfolgen.js` am Ende über die ganze Aufnahme (Kleidung, Platz, wie viel jemand geht). Zuschauer werden so nicht mitgezählt. `entwirren` prüft beide Wege gemeinsam, damit zwei Leute mit gleicher Kleidung nicht vertauscht werden.
- Punkte im Duell (`fein`): je Sekunde bis 100, 60 % wie genau die Schritte der letzten 4 Sekunden passen, 40 % ob der Körper gedreht ist wie in der Vorlage, ohne Serien-Bonus. Die Sterne kommen aus der großzügigeren Wertung des Spiels, dort haben zwei gute Tänzer beide fast volle Punkte. Gewichte sind ein Vorschlag, geprüft an fünf Tänzen zu „Iko Iko“.
- Blickwinkel: Wer seitlich neben der Kamera steht, wird schräg gefilmt und wirkt dauerhaft um einige Grad verdreht (gemessen 4 bis 13 Grad in drei echten Duellen). `fein` zieht diesen festen Winkel je Person ab (höchstens 25 Grad, ab 20 gewerteten Sekunden), sonst verliert, wer weiter außen steht.
- Aussehen des Duells: `paar-spiel/duell.css`, nur aktiv mit `body.duell`; „Zu zweit tanzen“ bleibt wie es war. `logo.png` ist das Logo aus dem Spiel.
- `PW.duell` zählt nur Sekunden, in denen beide zu sehen sind. Einen Sieger gibt es ab 3 von 100 Punkten Abstand im Durchschnitt; dieselbe Aufnahme leicht verändert gemessen schwankt um etwa 1, bei vielen fehlenden Bildern um gut 2.
- Geteiltes Bild beim Tanzen und im Ergebnis. Den Zwischenstand beim Tanzen liefern `schnell.js` (MediaPipe, eine Erkennung je Tänzer, der andere ist grau abgedeckt) und `rechner.js`. Beim Aufstellen wird gemessen, ob das Gerät das schafft (`ZU_LANGSAM`), sonst kommen die Punkte nach dem Tanz. Die endgültigen Punkte rechnet immer `paar.js`, 5 Bilder pro Sekunde reichen dafür.
- In der Mitglieder-App (satanz) liegen Kopien von `index.html`, `paar-spiel/`, `duell/` und `paartanz-test/erkennung/` unter `static/just-lentz/`. Dort holt die Seite die Tänze vom Server, prüft, ob ein Mitarbeiter angemeldet ist (`nurTeam`), und lädt MediaPipe aus dem Netz (`SATANZ`). Der Knopf „Zum Tanz-Duell“ im Spiel erscheint nur dort und nur für Mitarbeiter.

## Party-Modus (Test, `party/`)

Mehrere tanzen nacheinander denselben Tanz vor einem Gerät, dazwischen steht die Rangliste groß auf dem Bildschirm. `index.html` lädt `party/party.js` nur mit `?party` in der Adresse und übergibt das Spiel als `window.JLSPIEL`; ohne `?party` ändert sich nichts.

- Namen und Punkte liegen nur im `sessionStorage` des Geräts (überstehen ein Neuladen, weg beim Schließen). Nichts geht in die Bestenliste, nichts wird aufgenommen, das Mikrofon bleibt aus.
- Kurze Runden: `laden` setzt `start` und `ende` der Tanzdatei, gezählt wird ab dem ersten Schritt. Alle tanzen dieselbe Stelle.
- Punkte 0 bis 1000 ohne Serien-Bonus, erst am Ende sichtbar. Linedance rechnet `PW.duell` aus `paar-spiel/wertung.js`, weil die Punkte des Spiels bei guten Tänzern alle voll sind. Andere Tänze: Mittel aus der Wertung des Spiels. Dieselbe Aufnahme mehrmals gemessen ergab 832 bis 851, eine andere 603 bis 639, darum gilt unter 40 Punkten Abstand „praktisch gleich gut“.
- Beim Aufstellen zeigt ein Rahmen, wen die Erkennung sieht. Losgetanzt wird erst, wenn die Person ganz im Bild ist.
