# Changelog

Alle nennenswerten Änderungen an diesem Projekt. Format nach [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionierung nach [Semantic Versioning](https://semver.org/lang/de/).

## [2.15.0] – 2027-01-01

### Neu
- **Verbindung zum Spidi Hub**, freiwillig und nur mit Docker (`SPIDI_HUB_URL` und `SPIDI_HUB_KEY`): Der Server meldet aus dem Fahrtenbuch Rennen, Strecken, Podestplätze, Sterne und Parkfelder. Ohne Hub ändert sich nichts, mit `LAN_ONLY=off` bleibt der Hub aus
- **Extras fürs Kart** aus den anderen Spidi-Spielen: **Gold** für drei Goldmedaillen in Spidi Ski, das **Inselmuster** für zwei geschaffte Welten in Spidi Islands und die **Krone** auf dem Helm für einen besiegten Boss in Spidi Run. Anziehen unter **Fahrer**, zu sehen im Kart-Rennen und im Battle, auch für die Mitspieler im Netzwerk. Sie ändern nur das Aussehen
- **Spidi-Badges** über alle Spiele stehen beim Fahrer, der Lieblings-Badge neben dem Namen. Die Rangliste zeigt weiterhin nur den Namen

## [2.14.0] – 2027-01-01

### Neu
- **Fahrer**: Jeder hat ein Profil mit Name, Farbe und seinen zuletzt gewählten Fahrzeugen. Vor dem Rennen wählt man auf jedem Platz einen Fahrer oder fährt wie bisher als Gast, auch im Splitscreen zu viert, in der Übungsstadt und im Netzwerkspiel
- **Fahrtenbuch** pro Fahrer: beendete Rennen, Kart-Rennen, Podestplätze, gefahrene Strecken, Sterne und Parkfelder in der Übungsstadt und die schnellste Runde pro Strecke
- Die Fahrer stehen **auf allen Geräten** zur Wahl, die das Spiel vom gleichen Server laden. Ohne Verbindung geht nichts verloren, der Abgleich folgt beim nächsten Besuch. In der Android-App bleiben sie auf dem Gerät
- Namen und Fahrzeuge aus den bisherigen Einstellungen lassen sich unter **Fahrer** mit einem Klick übernehmen

### Geändert
- Neue Einträge in der Rangliste merken sich den Fahrer. Bestehende Einträge bleiben, wie sie sind

## [2.13.0] – 2027-01-01

### Geändert
- **Update-Knopf**: Der Ablauf ist jetzt in allen Spidi-Spielen gleich und kommt als Kopie aus dem Spidi Kit. Die Windows-App prüft den Installer selbst mit der Prüfsumme von GitHub
- **Update-Knopf für Docker neu einrichten:** Wer `scripts/docker-update.sh setup` benutzt hat, führt nach `git pull` einmal `scripts/update-docker.sh install` und `docker compose up -d` aus. Das Passwort steht neu in `.env`. Startet die neue Version nicht, läuft wie bisher die alte weiter
- **Der Server antwortet nur noch im Heimnetz.** Besucher aus dem Internet bekommen eine Absage. Wer das Spiel bewusst im Internet anbietet, setzt `LAN_ONLY=off`. Der Docker-Port ist nur noch über IPv4 offen

### Intern
- Personen, Schnee und der Helikopter mit Rumpf und Aussenhaut der Flugzeuge kommen neu als Kopie aus dem Spidi Kit (`client/src/kit/`), der Sammlung der gemeinsamen Modelle aller Spidi-Spiele. Am Aussehen ändert sich nichts. `npm run kit:check` prüft die Kopien, auch in der CI

## [2.12.0] – 2026-12-27

### Neu
- **A400M** am Flughafen der Übungsstadt: Jedes dritte startende Flugzeug ist der Transporter mit seinen vier Propellern, aus Spidi Flight
- Lauberhorn: **Die Tore fallen um**, wenn ein Auto hineinfährt, und bleiben bis zum nächsten Rennen liegen

### Geändert
- **Verkehrsflugzeuge** in der Übungsstadt und auf den Strecken Flughafen und Flughafen Kart sowie der **Rettungshelikopter** (auch der am Lauberhorn) sind die überarbeiteten Modelle aus Spidi Flight. Nach dem Start fahren die Flugzeuge das Fahrwerk ein

## [2.11.0] – 2026-12-27

### Neu
- **Neue Strecke Lauberhorn** (Offroad, nur Autorennen): die Weltcup-Abfahrt aus Spidi Ski verkehrt herum, vom Ziel bei Wengen 1000 Höhenmeter hinauf zum Starthaus. Piste, Gelände, Tore und alles daneben stammen aus Spidi Ski: Zielarena mit Tribünen und Publikum, Murmeli, Lotti und Flöckli, Netze, Wald, Gämsen und Steinböcke, Rettungshelikopter, Starthaus und Bergpanorama
- An der Wasserstation fährt man durch die **Unterführung der Wengernalpbahn**, im Brüggli-S über die **Brücke** mit dem Bach
- Die Strecke führt von A nach B statt im Kreis. Man fährt sie einmal und durch 26 **Tore**, jedes verpasste kostet 2 Sekunden. Pfeile zeigen das nächste Tor an. Vier Sprünge: Silberhornsprung, Haneggschuss, Hundschopf und Russisprung
- Ein **Fortschrittsbalken** am oberen Rand zeigt den Weg zum Ziel und darunter den Namen des Streckenabschnitts, vom Zielschuss bis zum Starthang

### Geändert
- **Container** im Hafen, am Flugplatz und im Fahrerlager des Speedways sind neu gebaut: gerippte Wände, Eckbeschläge, Türen mit Verriegelung, einige mit Aufschrift

## [2.10.0] – 2026-12-27

### Neu
- **Rettungshelikopter** aus Spidi Ski in der Übungsstadt: Er startet auf einem eigenen Helipad am Flughafen, landet auf dem Dach des Spitals und fliegt wieder zurück, immer im Kreis. Man hört ihn, wenn er in der Nähe ist

### Geändert
- **Sattelschlepper** im Hafen und im Fahrerlager des Speedways sind neu gebaut: Kabine mit Fenstern, Spiegeln und Kühlergrill, Auflieger mit drei Achsen, Container aus Wellblech mit Türen und Aufschrift
- Der Landeplatz auf dem Dach des Spitals ist etwas grösser

## [2.9.0] – 2026-12-27

### Geändert
- **Schiffe, Friedhof und Skaterpark** sind jetzt eigene Low-Poly-Modelle statt der Modelle von Kenney
- Hafen: Containerschiff, Massengutfrachter mit Kränen, Schlepper, Fischer-, Segel-, Motor-, Haus- und Ruderboote, Bojen sowie Schüttgutlager am Kai. Dieselben Boote fahren vor der Küstenstrasse
- Friedhof: Gräber mit Blumen, sechs Formen von Grabsteinen, Grüfte, Obelisk, Eisenzaun, Laternen, Bänke und Zypressen
- Skaterpark: Geländer, bemalte Grind-Boxen, Picknicktische, Paletten, Skateboards, bemalte Rampen und Stahlrohre an den Kanten der Quarterpipes. Die Geländer sind niedriger, man springt leichter darüber

### Behoben
- Die Hindernisse der Bänke im Friedhof standen quer zur Bank

## [2.8.0] – 2026-12-27

### Geändert
- **Industriehallen, Karts und Züge** sind jetzt eigene Low-Poly-Modelle statt der Modelle von Kenney
- Industrie: 15 Hallen, von der Sheddach-Fabrik bis zum Bürobau, dazu Silos, Kamine, Kühltürme, Wasserturm, Tanks und Windrad. Auch die Hangars und die Frachthalle am Flughafen sind neu
- Karts: Jedes der fünf Karts hat eine eigene Form mit Startnummer, Spoiler oder Auspuff und einen Fahrer mit Helm
- Züge: S-Bahn mit Führerstand an beiden Enden, Güterzug mit Lokomotive und verschiedenen Wagen

## [2.7.0] – 2026-12-27

### Neu
- **Lautstärke** im Hauptmenü und in der Pause: Aus, Leise, Normal, Laut. Die Wahl bleibt gespeichert, auch das Stummschalten mit `M`
- Wechselt man den Tab oder die App, pausiert das Spiel von selbst. Im Netzwerkspiel läuft das Rennen weiter, nur der Ton verstummt

### Geändert
- Hauptmenü: passt auf Laptops ganz ins Fenster, auch mit der neuen Ton-Zeile

### Behoben
- Server: Abgebrochene Downloads liessen Dateien offen. Nach genügend Abbrüchen konnte das den Server zum Absturz bringen
- Server: Fehlende Dateien unter `/assets/` geben jetzt 404 statt der Startseite. Ein alter Tab lud nach einem Update sonst HTML statt JavaScript

## [2.6.0] – 2026-12-27

### Geändert
- **Bäume und Felsen neu gebaut**: Fichten, Lärchen, Föhren, Eichen, Linden, Ahorne, Birken, Pappeln, Palmen, Büsche, Felsen, Kakteen, Holzstapel, Pilze, Zelt und Lagerfeuer in eigener Low-Poly-Form. In der Wüste sind die Felsen aus rotem Sandstein
- **Schatten bis zum Horizont**: Bäume, Felsen und Häuser werfen jetzt auf der ganzen Strecke Schatten, auch mit der Grafik **Niedrig**. Bisher endeten sie rund 100 m vor dem Auto
- **Schatten auf Handys und Tablets**: Mit der Grafik **Auto** werfen auch Autos und Menschen Schatten. Wird das Spiel dadurch zu langsam, schaltet es sie selbst ab
- Kräftigerer Unterschied zwischen Sonne und Schatten
- README: neue Bilder mit den neuen Bäumen und Schatten

## [2.5.0] – 2026-12-26

### Neu
- **Android-App** (APK, ab Android 8): Einzelrennen, Karts, Splitscreen und Übungsstadt ohne Server und ohne Internet, mit Touch-Steuerung oder Gamepad. Die Rangliste liegt auf dem Gerät. Fürs Netzwerkspiel gibt man die Adresse eines Servers im Heimnetz ein (mindestens diese Version)
- Update-Knopf in der Android-App (Hauptmenü → Credits)

### Behoben
- Touch-Steuerung: Gedrückte Knöpfe leuchten gelb, und die Symbole für Kamera und Pause sitzen in der Mitte

## [2.4.0] – 2026-12-26

### Geändert
- **Fussgänger neu gebaut**: Frauen, Männer und Kinder in eigener Low-Poly-Form mit verschiedenen Kleidern, Frisuren, Mützen und Rucksäcken, dazu Polizei, Feuerwehr und Ärzte in Uniform. Sie gehen, stehen und sitzen mit richtigen Bewegungen. Auch Hunde (vier Felle) und Kinderwagen sind neu
- **Häuser neu gebaut**: 21 Einfamilienhäuser (Giebel-, Walm-, Mansard-, Pult- und Flachdach, Garage, Carport, Balkon, Gauben, Solardach), 11 Geschäftshäuser mit Schaufenstern und Markisen, Hochhäuser, das Spital, die Fachwerkhäuser der Altstadt, die Backsteinhäuser und die Kirche in eigener Low-Poly-Form. Sie stehen in der Übungsstadt und an den Rennstrecken. Die Hindernisse folgen genau den Wänden: Unter Carports kann man durchfahren, und zwischen zwei Hausflügeln ist die Ecke frei
- Am Hang reichen die Fundamente bis in den Boden, statt an der Talseite zu schweben
- Wer auf einer Bank sitzt, sitzt jetzt richtig herum
- README: neue Bilder mit den neuen Häusern

## [2.3.0] – 2026-12-26

### Neu
- **Update-Knopf für Docker** (Hauptmenü → Credits), geschützt mit einem Passwort: Ein kleiner Helfer auf dem Server holt die neueste Version und startet den Container neu. Startet sie nicht, läuft wieder die bisherige. Einrichten mit `scripts/docker-update.sh setup`
- Fertiges Docker-Image bei jedem Release: `ghcr.io/defendeggu/spidi-race` für amd64 und arm64

### Geändert
- `docker compose up -d` holt das fertige Image, statt es selbst zu bauen. Selbst bauen: `docker compose up -d --build`

## [2.2.0] – 2026-12-26

### Geändert
- **Autos und Stadtverkehr neu gebaut**: Limousine, Sportlimousine, Kompaktsportler, zwei SUV, Pickup, Taxi, Polizei, Feuerwehr, Van, Lieferwagen und Ambulanz sind jetzt eigene Low-Poly-Modelle mit dunkel getönten Scheiben, Scheinwerfern, Spiegeln, Kennzeichen und richtigen Rädern. Sie ersetzen die Modelle von Kenney im Rennen, in der Stadt und am Flughafen
- Verkehr und geparkte Autos haben viel mehr verschiedene Lackfarben
- Geparkte Autos brauchen weniger Zeichenaufrufe (zwei statt fünf pro Modell)
- README: neue Bilder mit den neuen Autos

## [2.1.0] – 2026-12-26

### Neu
- **Update-Knopf in der Windows-App** (Hauptmenü → Credits): prüft auf GitHub, ob es eine neue Version gibt, lädt sie herunter, installiert sie und startet das Spiel neu

## [2.0.1] – 2026-12-26

### Geändert
- Abhängigkeiten aktualisiert: three.js 0.188 (mit @types/three 0.188), Server: `ws` 8.23.4
- Windows-App: Electron auf 45.8.2 aktualisiert
- README: neue Bilder von Stadt, Flughafen, Wohnwagen, Karts, Speedway und Frühstückstisch mit der Grafik von 2.0
- Windows-App: Das Release enthält neu `latest.yml`, die Grundlage für den kommenden Update-Knopf

## [2.0.0] – 2026-12-24

### Neu
- **Splitscreen für 3 und 4 Spieler** in allen lokalen Spielarten: Autorennen, Kart-Rennen, Kart-Battle und Übungsstadt. Das Bild ist in vier Viertel geteilt; zu dritt zeigt das freie Viertel eine grosse Karte
- **Geräte pro Spieler**: Tastaturhälften und Gamepads werden automatisch verteilt und lassen sich im Menü umstellen (Auto, WASD, Pfeiltasten, Gamepad 1–4). Fehlt ein Gerät, sagt das Menü, wem
- Duell in der Stadt zu dritt und zu viert: Start in den vier Ecken (Einparken: nebeneinander auf dem Übungsplatz), Ziele etwa gleich weit von allen, Punkteliste im Bild
- **Schönere Grafik** (Stufe «Hoch»): Sonnenschatten, Himmel mit Wolken, Wellen auf dem Wasser, Spiegelungen auf Lack und Scheiben, Bäume im Wind. Bricht die Bildrate ein, schalten sich die Schatten von selbst ab. «Niedrig» bleibt schlicht und schnell
- Bei 3 und 4 Spielern sinkt die Auflösung automatisch, wenn die Bildrate einbricht

### Geändert
- **Eigene Fahrzeuge neu gebaut**, mit glatten Karosserien, echten Radkästen, Fugen und besseren Rädern: Roki (nach Fotos des Originals), Steinbock DC, Weltenbummler (jetzt in Nardograu), Toro Fulmine und der Wohnwagen. Alle ohne Markenlogos; das goldene Emblem am Toro Fulmine ist weg
- **Flugzeuge neu gebaut**: runder Rumpf mit Cockpitfenstern und Türen, geschwungene Flügel mit Sharklets, Triebwerke und Fahrwerk
- Tower, Terminal, Fluggastbrücken, Windsäcke und Krankenwagen haben mehr Details
- Satteres Gras, verschiedene Grüntöne bei den Bäumen, natürlichere Farben
- Fällt ein Gamepad im Spiel aus, pausiert das Spiel mit einem Hinweis, und die anderen Spieler behalten ihre Gamepads (bisher rückten alle nach)
- Die Anzeige für den Raketensprung zeigt die Taste des Geräts, mit dem man fährt
- Kart-Battle: Die Karts auf den Startplätzen 3 bis 6 stehen in Strassenrichtung statt vor einem Ampelmast
- Rangliste: Splitscreen-Rennen tragen bis zu 4 Fahrer ein

### Behoben
- Splitscreen: Der Staub der Autos verdeckt in kleinen Bildausschnitten nicht mehr die ganze Sicht
- Menüs, die höher als das Fenster sind, lassen sich bis ganz nach oben scrollen

## [1.9.7] – 2026-12-24

### Geändert
- Windows-App: Electron auf 45.7 aktualisiert, electron-builder auf 26.18, esbuild auf 0.28
- Abhängigkeiten aktualisiert: Vite 8.4.6, tsx 4.23.16

### Sicherheit
- Windows-App, Bauwerkzeuge: `semver` in `app-builder-lib` per `overrides` auf 7.8.6 gezwungen (behebt ReDoS beim Lesen von Versionsbereichen); `npm audit` meldet nichts mehr

## [1.9.6] – 2026-12-14

### Geändert
- Abhängigkeiten aktualisiert: three.js 0.187, Vite 8.4, vitest 5.1, concurrently 10.1, fflate 0.8.4, @types/node 22.20.8

## [1.9.5] – 2026-12-14

### Sicherheit
- Server: `ws` auf 8.23 aktualisiert (behebt Speicher-Überlauf durch massenhaft Ping-Nachrichten)
- Windows-App: Electron auf 44.12.2 aktualisiert (behebt u. a. kompromittierte eMudhra-Zwischenzertifikate)
- Windows-App, Bauwerkzeuge: `tar`, `cross-spawn`, `minimatch` und `glob` per `overrides` auf behobene Versionen gezwungen, weil `electron-builder` noch die alten mitbringt; `npm audit` meldet nichts mehr

## [1.9.4] – 2026-12-14

### Neu
- Stadt: Ein **Spital** in der Hochhauszone. Das Haus mit dem grünen Kreuz trägt jetzt „SPITAL“-Schilder an der Fassade und auf dem Dach, hat einen Helikopterlandeplatz, ein „NOTFALL“-Schild über der Liegendanfahrt und ein blaues H-Schild am Trottoir. Zwei Krankenwagen fahren um den Block, mit Blaulicht vor, warten unter dem Vordach, setzen zurück und fahren weiter; sie halten für Spieler und Verkehr, der Verkehr hält für sie. Besucher laufen zum Eingang, Ärztinnen und Ärzte in Weiss sind unterwegs. Die anderen sechs Häuser mit dem gleichen Modell sind jetzt gewöhnliche Bürohochhäuser
- Stadt: Auf **Flachdächern** landen und darauf herumfahren (Supermarkt, Feuerwache, Polizeistation, Geschäfts-, Backstein- und Hochhäuser); über die Kante geht es wieder hinunter. Welche Dächer flach sind und wie hoch, misst das Skript `scripts/footprints.mjs` an den Modellen
- Stadt: **Feuerwehrleute** mit rotem Helm, dunkler Einsatzkleidung und Leuchtstreifen laufen an der Feuerwache herum

### Geändert
- Der Raketensprung funktioniert auch mit angekuppeltem Wohnwagen

### Behoben
- Mit Wohnwagen über eine Rampe springen: Der Wohnwagen fliegt jetzt mit, statt am Boden zu bleiben und am Landeort wieder aufzutauchen. Er hat eine eigene Höhe, die Deichsel neigt sich
- Die Triebwerke der Flugzeuge hingen vor den Flügeln in der Luft; sie sitzen jetzt an Pylonen unter den (gepfeilten) Flügeln

## [1.9.3] – 2026-12-13

### Neu
- Wohnwagen in der Stadt: Auf dem Parkplatz beim Flughafen steht ein Wohnwagen. Roki, der weisse Pickup (Steinbock DC) und der Camper (Weltenbummler) haben eine Anhängerkupplung. Rückwärts an die Deichsel fahren, und der Wohnwagen kuppelt an. Mit ihm fährt das Auto etwas gemächlicher und ohne Raketensprung; die Kamera geht höher und weiter nach hinten. Wer wieder auf dasselbe Parkfeld fährt (mit dem Wohnwagen oder dem Auto) und anhält, kuppelt ihn dort ab. Andere Autos prallen am Wohnwagen ab, und beim Zurücksetzen der Autos steht er wieder an seinem Platz

## [1.9.2] – 2026-10-31

### Behoben
- Der Windows-Build von 1.9.1 brach ab, weil der Test für die Rennuhr des Servers auf dem Windows-Rechner von GitHub zu knapp war (Windows-Timer feuern nur etwa alle 15,6 ms). Der Test läuft jetzt mit simulierter Zeit: gleich streng (höchstens ein Simulationsschritt Abweichung, nie zu schnell), aber unabhängig vom Betriebssystem. Am Spiel selbst ändert sich nichts; 1.9.2 enthält alle Änderungen von 1.9.1

## [1.9.1] – 2026-10-31

### Geändert
- Docker-Image, CI und Windows-Build laufen auf **Node 24 LTS** (`.nvmrc`); der Code bleibt mit Node 22 verträglich
- three.js 0.186, Vite 8 und esbuild 0.28 (im Bild geprüft: keine sichtbaren Unterschiede; Vite baut deutlich schneller), concurrently 10, `upload-artifact` 7 für den Windows-Build
- CI prüft bei jeder Änderung auch die Windows-App (Typecheck und Bundle)
- Dependabot schlägt keine Major-Updates von TypeScript, `@types/node` und dem Node-Image mehr vor (bewusste Schritte von Hand); Electron kommt als eigene Pull-Request

## [1.9.0] – 2026-10-31

### Hinzugefügt
- **Windows-App** mit Installer (`Spidi-Race-Setup-<Version>.exe`, Electron): Spiel und Server in einem eigenen Fenster, ohne Docker und Browser; Startmenü- und Desktop-Verknüpfung, `F11` für Vollbild, Rangliste und Einstellungen unter `%APPDATA%\Spidi Race`. Die App ist zugleich der Server fürs Netzwerkspiel; ist Port 8090 belegt, nimmt sie einen freien Port
- GitHub Actions baut den Installer bei jedem Versions-Tag auf Windows und hängt ihn an das GitHub-Release (mit den Änderungen aus diesem Changelog)

### Geändert
- Lobby und Netzwerkspiel-Seite zeigen in der Windows-App die Adresse im Heimnetz statt `127.0.0.1`

## [1.8.0] – 2026-10-31

### Hinzugefügt
- **Roki** (Offroad): höhergelegter roter Geländewagen nach dem Vorbild von rotekiste.ch: weisses Hochdach mit Markise, Schnorchel, Frontbügel mit Zusatzscheinwerfern und Seilwinde, Lampengitter, Riffelblech auf Motorhaube und Kotflügeln, Sandbleche, Heckleiter, drei Heckfenster, schwarze Felgen und schwarzes Reserverad an der Hecktür; fährt wie der Sahara Raider, mit Raketensprung; in Offroad-Rennen und in der Übungsstadt wählbar

### Geändert
- Die Micro-Spielzeugautos fahren nicht mehr in der Übungsstadt, sie bleiben auf dem Frühstückstisch
- Git-Historie bereinigt: Commits und Tags tragen keine persönlichen Mailadressen mehr (nur noch GitHub-Noreply), Mitwirkende mit abgekürztem Nachnamen
- Vite auf 6.4.5 aktualisiert (behebt eine Lücke im Dev-Server, das ausgelieferte Spiel war nicht betroffen)

### Hinzugefügt (Projekt)
- `SECURITY.md`: Sicherheitslücken vertraulich über GitHub melden, Hinweis auf den Einsatz im Heimnetz
- Dependabot: wöchentliche Update-Vorschläge für npm, GitHub Actions und das Docker-Basisimage

## [1.7.0] – 2026-10-24

### Hinzugefügt
- Übungsstadt und Kart-Battle: **Friedhof** – wer hineinfährt, bekommt eine rot blinkende Warnung mit Countdown („pietätlos“), nach 5 Sekunden ist die Fahrt vorbei
- **Fussgänger anfahren** gibt eine Verwarnung (auch Hund und Kinderwagen), beim dritten Mal ist die Fahrt vorbei; die Leute weichen langsamen Autos aus, schnellen nicht mehr ganz
- Reisende laufen zwischen Flughafen-Bahnhof und Terminal, drei Polizisten an der Polizeistation
- Raketensprung auch in der Luft, z.B. mitten im Sprung über eine Rampe

### Geändert
- Wer ausscheidet (Friedhof, Fussgänger, Hafenbecken), beendet nur die eigene Fahrt: im Duell und im Kart-Battle (auch im Netzwerk) fahren die anderen weiter; solche Fahrten zählen nicht
- Flughafen-Bahnhof näher am Terminal, zwischen Parkplatz und Flughafengebäude
- Fussgänger queren Strassen nur auf Zebrastreifen (Einkäufer am Spidi-Markt, Reisende über die Vorfeld-Zufahrt)
- Auf Gleisen und Schotter rüttelt das Auto wie auf den Offroad-Strecken, und der Motor rumpelt auf rauem Untergrund

 – 2026-10-24

### Hinzugefügt
- Übungsstadt: **Fussgänger** (Kenney Mini Characters): Frauen, Männer und Kinder in Parks, Gärten und auf den Plätzen, mit Hund oder Kinderwagen auf den Gehwegen, Einkäufer zwischen Parkplatz und Spidi-Markt, Spaziergänger auf dem Friedhof, Sitzende auf Bänken; sie springen zur Seite, wenn ein Auto kommt
- **Bahn bis zum Flughafen**: die S-Bahn fährt vom Ostbahnhof über den nördlichen Grünstreifen zum neuen **Flughafen-Bahnhof** und zurück, der Güterzug pendelt auf einem zweiten Gleis zwischen den Tunneln – es fährt immer mindestens ein Zug. Die Gleise sind offen und befahrbar, Züge schieben Autos beiseite
- **Flugzeuge in Bewegung**: eines rollt ständig über Rollweg und Vorfeldrand, ein anderes rollt zur Piste, hebt bei zwei Dritteln ab und steigt weg, danach kommt das nächste
- **Offroad-Park** zwischen Flughafen und Hafen: Rundkurs mit Kicker, Tisch-Sprüngen, Sand, Schlamm, Wasserloch und Schikane, Felsen und Kakteen aus dem Canyon
- **Feuerwache und Polizeistation** mit Feuerwehr- und Streifenwagen neben dem nördlichen Supermarkt
- Dampf aus den Kühltürmen des Kraftwerks
- Alle Strassen-, Offroad- und Micro-Autos sind in der Übungsstadt wählbar (gezähmt auf ca. 65–85 km/h)
- Raketensprung auch für Sturmvogel RS und Steinbock DC (in allen Modi)
- Neues Übersichtsbild der Stadt im README

### Geändert
- Weltenbummler in der Stadt: 80 km/h
- Sterne sammeln (allein und im Duell): der nächste Stern erscheint weiter weg (mindestens rund 220 m, weitere Ziele häufiger)
- Einparken: das Zielfeld hat dieselbe hohe Lichtsäule wie ein Stern

### Behoben
- Frachthalle am Flughafen: unsichtbare Wand – das Hallenmodell stand 8,6 m neben seiner Kollisionsbox
- Kirche: keine offenen Bögen mehr im Kirchenschiff, das Portal hat eine Tür – man sieht nicht mehr durch das Gebäude

 – 2026-10-20

### Geändert
- **Flughafen-Rennstrecke neu** (5,2 km), nach einem Luftbild des Zürcher Flughafens nachgezeichnet: Start und Ziel auf der langen Schräg-Piste 14/32, an ihrem Ende rechts auf den Rollweg über die Querpiste 10/28, rechts entlang der Docks, ein Haken ins Vorfeld (scharf links, Haarnadel rechts), schräg über die Hauptpiste 16/34 in eine weite Schleife, zurück über 10/28 und 16/34 direkt an ihrer Kreuzung, Schlenker auf den Parallelrollweg, über den Schnellabrollweg auf 16/34 und durch die Haarnadel am Pistenende zurück auf 14/32
- Flughafen-Gelände wie in Zürich angeordnet: 14/32 östlich von 16/34, Querpiste 10/28 schräg über 16/34, Dock E zwischen den Pisten, Terminal mit Dock A und B südlich der Querpiste, Parallelrollweg östlich der Hauptpiste mit Rollwegbrücke über eine Servicestrasse, Vorfeld West mit Aussenpositionen. Die Kartstrecke bleibt unverändert
- Startende Flugzeuge: im Autorennen auf 34 (steigen über die Strecke weg), im Kart-Rennen auf 28 und 14
- Bestzeiten der alten Flughafen-Strecke passen nicht mehr zur neuen Strecke

## [1.4.1] – 2026-10-19

### Geändert
- README: neues Übersichtsbild der Übungsstadt von oben, mit Flugplatz, Bahnhof und Hafen

## [1.4.0] – 2026-10-19

### Hinzugefügt
- **Flugplatz in der Übungsstadt** auf dem Grünstreifen im Westen (Stadtgrenze nach Westen verschoben): gerade Piste entlang dem Rand, Parallelrollweg mit drei Verbindungen, Vorfeld, Terminal mit Fluggastbrücken, Frachthalle mit ein paar Containern, Tower, Windsack, Parkplatz; geparkte Flugzeuge am Terminal, auf dem Vorfeld, an der Frachthalle und auf dem Rollweg, eines am Pistenende startbereit. Piste, Rollweg und Vorfeld sind befahrbar, die Flugzeuge sind Hindernisse, auf der Stadtkarte eingezeichnet
- Flughafen: dritte, schräge Piste 14/32; die Querpiste 10/28 kreuzt nun beide anderen Pisten (wie in Zürich), Vorfeld Nord, Frachtvorfeld mit Frachthalle und Containern, deutlich mehr Flugzeuge (Vorfeld Nord, Fracht, Rollweg, Pistenanfang) und zwei Flugzeuge, die immer wieder auf 28 und 14 starten und über die Strecke wegsteigen
- Raketensprung des Weltenbummlers auch am Gamepad: △ (PlayStation, Logitech Chillstream) bzw. Y

### Geändert
- **Flughafen-Rennstrecke neu** (5,1 km): über alle drei gekreuzten Pisten – lange Gerade auf 16/34, links auf 10/28, Haarnadel auf die Schräg-Piste 14/32, dann über Rollweg „W“ mit einer Schleife über das Vorfeld (vier 90°-Ecken) zurück auf 16/34. Alle Pisten mit Beton-Belag. Die Rollwegbrücke bleibt als Kulisse. Die bisherigen Bestzeiten der Flughafen-Strecke wurden gelöscht
- **Älteste Strecken aufgefrischt** mit den Gebäuden der Übungsstadt und mehr Farben: Alpenpass mit bunten Chalets, Fachwerkdorf am Start und Laubbäumen im Tal; Küstenstrasse mit allen 21 Haustypen und Altstadthäusern in vielen Farben, Fischer- und Segelbooten und Bojen; Downtown mit eingefärbten Geschäftshäusern, Hochhäusern und Backsteinhäusern, mehr Baumarten; Speedway mit Fahrerlager im Innenraum (Garagen, Team-Transporter, Container, Rennleitung) und mehr Baumarten
- Weltenbummler: Verfolgerkamera so hoch und weit hinten wie beim Feuerwehrauto (in allen Modi), damit man über den Camper hinwegsieht
- Gamepad-Belegung in allen Modi gleich (Rennen, Kart-Rennen, Battle, Übungsfahrt): Kamera wechseln immer mit Select / Back (oder Steuerkreuz ↑), Handbremse □ / X (oder R1 / RB); △ / Y ist Raketensprung bzw. im Kart-Rennen das Item
- Steuerungsseite und README zeigen die neue Belegung

## [1.3.0] – 2026-10-19

### Hinzugefügt
- Drei neue Fahrzeuge von Markus K. (Pull Request #2), prozedural modelliert, auch als Stadt-Varianten:
  - **Weltenbummler** (Strasse): anthrazitfarbener Camper mit Aufstelldach und **Raketensprung** mit Fassrolle – Spieler 1 `F`, Spieler 2 `Num 2` / `Entf`, Touch-Knopf „ROCKET“; HUD mit Schub, Landung und Abkühlzeit
  - **Steinbock DC** (Offroad): weisser Doppelkabinen-Pickup mit offener Ladefläche und Geländereifen
  - **Toro Fulmine** (Strasse): oranger V12-Supersportwagen
- Tests für Raketensprung und Fassrolle

### Geändert
- Fantasienamen und deutsche Beschreibungen statt Markennamen, ohne Markenlogos am Kühlergrill

## [1.2.0] – 2026-10-19

### Hinzugefügt
- **Flughafen** als gemeinsame Welt (angelehnt an einen grossen Schweizer Landesflughafen, nicht massstabsgetreu, ohne Namen und Logos): lange Nord-Süd-Piste mit Parallelrollweg, kreuzende Piste im Norden, Rollwege, Vorfeld, Terminal, Dock A und Dock B mit Fluggastbrücken, Tower, Hangars, Rollwegbrücke über eine Servicestrasse
- **Flughafen** (nur Autorennen, 5,7 km): 2,4 km Vollgas auf der Piste, zurück über den Parallelrollweg mit 90°-Abzweigen und unter der Rollwegbrücke durch
- **Flughafen Kart** (nur Kart-Rennen, 3,4 km, Runde ca. 1:50): Start-Ziel-Gerade auf der Piste, dann schneller Bogen, Schikane, S-Kurven, Haarnadel am Tower und 90°-Ecken entlang der Hangars; die ?-Boxen-Reihen liegen nach dem Bogen, auf der Geraden an den Hangars und vor der letzten Kurve
- Prozedurale Passagierjets im Low-Poly-Stil (4 Farbvarianten, instanziert), Pisten- und Rollwegmarkierungen, Befeuerung, Windsäcke, Vorfeld-Fahrzeuge, Zaun und Baumgruppen
- Strecken können einem Modus zugeordnet werden (`modes: ['race']` / `['kart']`); Menü, Lobby, Server und Rangliste zeigen je Modus nur die passenden Strecken. Alle bisherigen Strecken bleiben unverändert in ihren Modi
- Tests für beide Flughafenstrecken, die Modus-Zuordnung, die Lage der ?-Boxen, den Abstand der Kulisse zur Fahrbahn und Items auf der Kartstrecke

### Geändert
- Die Entwickleransicht `?view=<strecke>@<meter>` kennt Strecken-IDs mit Bindestrich

## [1.1.0] – 2026-10-17

### Hinzugefügt
- Netzwerk-Lobby: Gäste melden sich mit **Bereit**; der Host sieht „Rennen starten (2/3 bereit)“, und der Start fragt einmal nach, solange er allein ist oder nicht alle bereit sind. Nach jedem Rennen bestätigen alle wieder
- Die Lobby zeigt pro Fahrer den Status (Host, bereit, noch nicht bereit, fährt, wartet aufs nächste Rennen), die Rennart und die Adresse für Mitspieler
- Kommt jemand während eines Rennens in die Lobby, bekommt der Host im Rennen eine Meldung

### Geändert
- Netzwerkspiel: Beim Beitreten gibt man nur noch Namen und Spielerzahl an. Das Fahrzeug wählt man in der Lobby mit der grossen Fahrzeugkarte, immer passend zur eingestellten Rennart (Strasse, Offroad, Micro oder Kart) – vorher wählte man zuerst ein Strassenauto, das bei Offroad- oder Kart-Rennen wieder ersetzt wurde

## [1.0.1] – 2026-10-17

### Hinzugefügt
- **Logitech Chillstream** (046d:cad1) wird als PlayStation-Controller erkannt und hat dieselbe Belegung wie der PS3-Controller (✕ Gas, ○ Bremse, □/R1 Handbremse, △ Kamera bzw. Item, Select, Start, beide Sticks, Steuerkreuz), auch ohne Standard-Belegung des Browsers (Logitech-Tastenreihenfolge, Steuerkreuz als Hat-Achse unter Linux und Windows)

## [1.0.0] – 2026-10-17

Erste stabile Version: Das Spiel ist auf echter Hardware getestet.

### Hinzugefügt
- **Zweiter Skaterpark** neben dem Parkplatz des zweiten Supermarkts, gleich aufgebaut wie der erste (Funbox, Kicker mit Landung, Halfpipe, Quarterpipe, Rails, Grind-Boxen, Bänke); die übrige Stadt bleibt unverändert
- **Gas am Gamepad über einen Stick** (Steuerung → „Gas am Gamepad“): *Trigger / Taste* wie bisher, *Rechter Stick* (hoch = Gas, runter = Bremse / Rückwärts, gelenkt wird mit dem linken Stick) oder *Linker Stick* (Lenken und Gas mit einem Stick). Trigger und Tasten geben in jeder Einstellung weiterhin Gas; die Steuerungshilfe der Übungsfahrt zeigt die gewählte Belegung

### Geändert
- README: alle Screenshots neu (Version 1.0.0), dazu neue Bilder von Kart-Rennen, Kart-Battle, Skaterpark und Hafen
- Entwicklerhilfe `?townview=x,z,Blickrichtung,Höhe` kennt `&nofog` (Stadtübersicht ohne Nebel)

### Behoben
- Stadt: Keine unsichtbaren Wände mehr in der Luft. Geparkte Autos, Strassenlaternen, Bäume, Gebäude, Vordach-Pfosten, Tanks und Containerstapel reichen in der Kollision nur noch so hoch wie ihr Modell – vorher waren sie unendlich hoch, und wer aus der Quarterpipe über den Parkplatz sprang, prallte mitten in der Luft ab

## [0.19.0] – 2026-10-16

### Hinzugefügt
- **Grafik-Einstellung** im Hauptmenü: Auto, Hoch oder Niedrig (ohne Kantenglättung, geringere Auflösung)
- **Bis zu 3 Items sammeln** in Kart-Rennen und Battle: sie werden nacheinander eingesetzt, die gesammelten stehen klein neben dem Item-Slot
- Netzwerkspiel: eigene Schüsse, Minen, Schild und Turbo erscheinen sofort beim Drücken, der Server bestätigt sie; ein abgelehnter Einsatz verschwindet wieder

### Geändert
- Neue Kart-Fahrer: kleiner, mit Helm in der Kartfarbe, weissem Streifen und dunklem Visier, Rennanzug und Händen am Lenkrad – statt der grossen, blassen Kugel

### Behoben
- Stadt: Über niedrige Hindernisse (Rails, Grind-Boxen, Bänke, Paletten, einzelne Container, Hütchen, Poller) kann man jetzt springen – vorher stiess man in der Luft an ihren unsichtbaren Grundriss
- Skaterpark: Seiten- und Rückwände der Rampen sind jetzt Wände, an denen man abprallt. Vorher wurde ein Auto, das tief dagegen flog, schlagartig nach oben gerissen oder mit Tempo seitlich hineinfahrend bis zu 30 m hoch katapultiert

## [0.18.0] – 2026-10-16

### Hinzugefügt
- **Kart-Battle im Netzwerkspiel**: Der Host wählt in der Lobby „Kart-Battle in der Stadt“ und 0–4 Computer-Karts, insgesamt bis zu 8 Karts (zwei neue Startkreuzungen)
  - der Server führt Ballons, Item-Boxen, Projektile, Minen, Treffer, die Bots und den Sturz ins Hafenbecken; jedes Gerät fährt seine eigenen Karts
  - Ergebnis für alle mit „Zurück zur Lobby“; wer das Spiel verlässt, scheidet aus

### Geändert
- Kart-Battle: keine Ballons mehr über den Karts – die Ballons stehen nur noch im HUD; ein Treffer zeigt einen kleinen weissen Puff

## [0.17.0] – 2026-10-16

### Hinzugefügt
- **Kart-Rennen im Netzwerkspiel**: Der Host schaltet in der Lobby auf „Kart-Rennen mit Items“; alle wählen ihr Kart direkt in der Lobby
  - der Server führt Item-Boxen, Würfeln nach Platzierung, Projektile, Minen und Treffer für alle sowie die KI-Karts mit ihrer Item-Taktik
  - Clients senden nur „Item benutzen“ und den Drift-/Boost-Zustand ihrer Karts; Treffer, Schild und Turbo kommen mit den Snapshots zurück
  - Online-Kart-Zeiten trägt der Server in die Kart-Rangliste ein

## [0.16.0] – 2026-10-16

### Hinzugefügt
- **Touch-Steuerung** für Smartphones und Tablets (Spieler 1): Lenkfeld links, Gas, Bremse, Drift und – in den Kart-Modi – Item rechts, Kamera und Pause oben; mehrere Finger gleichzeitig, Hinweis bei Hochformat, Vollbild beim Spielstart, kein Zoomen oder Scrollen
- Leichtere Grafik auf Touch-Geräten (geringere Auflösung, keine Kantenglättung)

### Behoben
- Spielschleifen: Ein negativer Zeitschritt (der erste Bild-Zeitstempel kann vor `performance.now()` liegen) konnte die Physik für viele Sekunden anhalten
- „Nochmal“ und „Neustart“ entfernten das HUD des neuen Spiels: Jedes Spiel räumt jetzt nur noch seine eigenen HUD-Elemente weg

## [0.15.0] – 2026-10-15

### Hinzugefügt
- **Kart-Battle in der Stadt** (Kart-Menü → „Battle in der Stadt“): 1 oder 2 Spieler im Splitscreen und 0–4 Computer-Karts
  - je 3 Ballons über dem Fahrer, ein Treffer kostet einen, ein Sturz ins Hafenbecken alle; wer zuletzt Ballons hat, gewinnt, spätestens nach 3 Minuten
  - ?-Boxen auf jeder zweiten Kreuzung, Projektile prallen an Gebäuden ab, Zielsucher jagen das nächste Kart
  - Bots fahren über das Strassenraster zu Boxen und Gegnern und setzen ihre Items gezielt ein
  - HUD mit Ballons aller Karts, Restzeit, Item-Slot; Ergebnis mit Platzierung, Ballons und Treffern

### Geändert
- Die Item-Logik arbeitet mit „Arenen“ (Strecke oder Stadt), die Kart-Regeln mit beliebiger Fahrphysik darunter

## [0.14.0] – 2026-10-15

### Geändert
- Hafen: viel voller – zwei Containerlager mit Stapeln bis drei hoch, Sattelschlepper, zwei weitere Lagerhallen; Container und Lastwagen in echten Massen (40- und 20-Fuss-Container)
- Hafen: kein Geländer und keine Poller mehr am Kai. Wer ins Wasser fährt, fällt hinein (mit Fontäne) und die Fahrt ist zu Ende – ohne Ranglisten-Eintrag; im Duell gewinnt dann der andere
- Skaterpark: Die Quarterpipes haben oben keine Wand mehr, schnelle Autos springen über die Kante; die Figuren sind entfernt
- Karts fahren etwa 30 % schneller (Höchstgeschwindigkeit und Beschleunigung jedes Karts im gleichen Verhältnis)
- Industrieareal: Container in echter Grösse statt der viel zu breiten Kit-Modelle, teils gestapelt; das Windrad dreht sich
- README: neues Übersichtsbild der Stadt aus der Vogelperspektive; `.nvmrc` mit Node 22

## [0.13.0] – 2026-10-15

### Hinzugefügt
- **Kart-Rennen mit Items** (Hauptmenü): auf allen Strassen- und Offroad-Strecken, allein oder im Splitscreen, gegen KI-Karts
  - 5 Karts mit Alien-Fahrern aus dem Kenney Car Kit
  - ?-Boxen in drei Reihen pro Runde, Item nach Platzierung gewichtet, Roulette im HUD
  - Items: Blaster (prallt an der Leitplanke ab), Zielsucher, Mine, Turbo, Schild; Treffer lassen das Kart drehen, danach kurz unverwundbar
  - Drift-Boost in drei Stufen mit farbigen Funken, Hüpfer beim Driftstart (über Minen springen)
  - KI-Karts setzen Items gezielt ein und driften in engen Kurven
  - Treffer mit fliegenden Trümmerteilen, Kamera-Wackler, Meldungen „Getroffen von …“, Projektile auf der Minikarte, synthetisierte Sounds
  - Item-Taste: `E` / `Ende` / `-` / `Num 1`, am Gamepad Y bzw. △ (die Kamera liegt im Kart-Rennen auf Back/Select bzw. Steuerkreuz hoch)
  - Eigene Kart-Ranglisten pro Strecke mit Umschalter „Autos / Karts“
- Die Item-Logik ist rein, deterministisch und ohne Browser (`shared/src/items.ts`), als Grundlage für spätere Netzwerk-Kart-Rennen

## [0.12.0] – 2026-10-15

### Hinzugefügt
- Übungsstadt erweitert, die bestehenden Quartiere bleiben unverändert:
  - **Hafen** am Südrand: Kai mit Pollern und Barriere, Lagerhallen, Containerstapel, Parkfelder; im Wasser festgemachte Frachter, Schlepper, Fischer- und Hausboote, Bojen und drei fahrende Boote
  - **Bahn** am Ostrand: eingezäuntes Gleis zwischen zwei Tunnelportalen, Backstein-Bahnhof mit Bahnsteig, Vordach und Parkplatz; S-Bahn und Güterzug fahren abwechselnd ein, halten 15 s und fahren weiter
  - **Skaterpark** (statt eines Parks): Funbox, Kicker mit Landung, Halfpipe und Quarterpipe sind befahrbar – Autos fahren hoch, springen und landen; dazu Rails, Grind-Boxen, Bänke und Skater
  - **Kirche mit Friedhof** (statt eines Häuserblocks neben der Altstadt): Kirche aus Steinwänden mit Turm, Spitzhelm und Kreuz; Friedhof mit Eisenzaun und zwei Toren, Grabreihen, Grüften, Laternen, Kiefern und Bänken
  - Neue Sterne und Parkfelder im Hafen, am Bahnhof und im Skaterpark; die Stadtkarte zeigt Hafen und Bahn
- Neue CC0-Modelle: Kenney Mini Skate, Watercraft Kit, Train Kit, Graveyard Kit, Blaster Kit (für den Kart-Modus) sowie Karts und Trümmerteile aus dem Car Kit

### Behoben
- Die Bäume der Übungsstadt wurden doppelt gezeichnet

## [0.11.2] – 2026-10-15

### Sicherheit
- Der Server stürzt nicht mehr ab, wenn er kaputte Nachrichten (`null`, leere Spieler, leere Autos) oder kaputte URLs (`/%E0%A4%A`, `//`) bekommt; das waren 5 Wege, das Spiel für alle mit einer einzigen Nachricht zu beenden
- Autozustände aus dem Netz werden bereinigt (Typen, Wertebereiche), und kein Auto kann sich mehr weiter bewegen, als es fahren kann (Speedhack)
- Rangliste: Untergrenze je Auto statt pauschal 396 km/h, Auto muss zur Streckenklasse passen, Netzwerkrennen trägt nur der Server ein, Rate-Limit 10 Einträge pro Minute und IP; ohne `track` liefert die API nur noch die Top 50 jeder Wertung
- WebSocket nimmt nur Verbindungen von der eigenen Seite an (Origin-Prüfung); Pfadprüfung der Statik mit `relative()` statt Präfixvergleich
- Sicherheits-Header (Content-Security-Policy, `nosniff`, Referrer-Policy)
- Docker: Node 22 statt des abgelaufenen Node 20, gehärtete `docker-compose.yml` (schreibgeschützt, keine Capabilities, Speicherlimit)
- Abhängigkeiten: Vitest 5, esbuild 0.25, fflate 0.8.3 – `npm audit` meldet 0 Schwachstellen

### Behoben
- Die Rennuhr im Netzwerkspiel lief 3 % zu schnell (Node rundet `setInterval` ab); die Server-Schleife rechnet jetzt auf Echtzeit
- Geisterspieler: Verbindungen ohne Antwort auf Ping werden nach etwa 30 s getrennt
- Die Rangliste schreibt gebündelt und asynchron (höchstens alle 2 s) und blockiert das Rennen nicht mehr; beim Stoppen des Containers wird Ungespeichertes noch geschrieben, Schreibfehler werden deutlich gemeldet
- Statische Dateien mit ETag/304 und gzip: Modelle und Texturen werden nicht mehr bei jedem Aufruf neu geladen

### Geändert
- Menü-Code aufgeteilt (`ui/app.ts`, `menus`, `town`, `results`, `lobby`, `widgets`, `prefs`); alle HTML-Templates escapen Einsetzungen automatisch (`ui/html.ts`)
- Die Ranglisten-Ansicht lädt pro Strecke
- CI mit GitHub Actions (Typecheck, Tests, Build)
- Neue Tests für Server (Absturzversuche, Rechte, Speedhack, Uhr, Ping), HTTP (URLs, Pfade, Header, Origin, Rate-Limit) und das Escaping

## [0.11.1] – 2026-10-14

### Behoben
- Backstein-Viertel: Die Häuser waren unvollständig (teils nur 3 Wände, frei stehende Rahmenteile), weil die Fassadenplatten des Retro Urban Kits nach innen zeigten; jetzt sind alle vier Seiten geschlossen, Ladenfronten mit Markisen zur Strasse
- Hochhauszone: Unter dem Vordach des Hochhauses mit Eingangsdach kann man jetzt durchfahren; nur die beiden Stützen sind Hindernisse. Allgemein kollidieren Gebäude der Übungsstadt nur noch mit ihren Wänden am Boden (gemessen aus den Modellen mit `scripts/footprints.mjs`), nicht mehr mit Vordächern und Dachüberständen

## [0.11.0] – 2026-10-14

### Hinzugefügt
- **Übungsstadt mit Quartieren**: Backstein-Viertel (Retro Urban Kit), Altstadt mit Fachwerkhäusern und Marktplatz samt Brunnen (Fantasy Town Kit), Industriequartier mit Hallen, Wasserturm, Windrad und Containerlager sowie ein Kraftwerk mit Schornsteinen (City Kit Industrial)
- **Zwei Supermärkte** („SPIDI MARKT“), jeder direkt neben einem Parkplatz, mit Vorplatz, Eingang zum Parkplatz und Einkaufswagen-Unterstand
- **Farbvielfalt**: Wände und Dächer werden pro Gebäude aus Farbpaletten gewählt (Shader färbt die Palettenfelder der Kenney-Kits um); alle 21 Haustypen des Suburban-Kits
- Hochhauszone in der Mitte mit unterschiedlich hohen und getönten Türmen und einer Plaza mit Brunnen, Bänken und Bäumen
- Stadtkarte im HUD zeigt die neuen Quartiere; Entwickler-Ansicht `?townview=x,z,richtung,höhe`
- Neue CC0-Assets: Kenney City Kit Industrial, Fantasy Town Kit, Retro Urban Kit

### Geändert
- Anzahl und Lage der 5 Parkplätze, Übungsplatz und Hochhauszone bleiben unverändert; ersetzt wurden Einfamilienhaus-Blöcke am Rand, zwei Geschäftsblöcke und zwei Parks

## [0.10.1] – 2026-10-12

### Geändert
- PlayStation-Controller: Handbremse wieder auf □ (wie vor 0.9.1), ✕ gibt wieder Gas

## [0.10.0] – 2026-10-12

### Hinzugefügt
- **Übungsfahrt mit Ende und Rangliste**: Bei Sterne sammeln und Einparken wählt man 5, 10 oder 20 Ziele; nach einem Countdown läuft die Zeit, bis alle geschafft sind. Ergebnis mit schnellstem Ziel und Eintrag in die neuen Ranglisten **Stadt: Sterne** und **Stadt: Einparken** (je Anzahl Ziele)
- **Splitscreen-Duell** in der Stadt: Start in entgegengesetzten Ecken, beide jagen dasselbe Ziel, das ungefähr gleich weit von beiden entfernt erscheint; Punkt für den Schnelleren, nach 3 Minuten gewinnt, wer mehr Punkte hat
- HUD der Übungsfahrt mit Zähler, Uhr bzw. Restzeit und Countdown

### Geändert
- Der bisherige 2-Spieler-Modus mit getrennten Zielen entfällt; zu zweit gibt es „Frei fahren“ oder das Duell

## [0.9.1] – 2026-10-12

### Geändert
- PlayStation-Controller: Handbremse auf ✕ statt □; □ gibt jetzt Gas (wie R2)
- Übungsfahrt: Die Kamera richtet sich nach der Höhe des Autos; bei Familienauto, Taxi, Polizei und Feuerwehr sitzt sie höher und weiter hinten, man sieht über das Auto hinweg
- Die Steuerungshilfe zeigt die Knöpfe passend zum Controller (Xbox oder PlayStation)

### Behoben
- Xbox- und andere Standard-Controller ohne Standard-Belegung (z. B. Firefox unter Linux): das Auto lenkte dauernd nach links, weil der linke Trigger als rechter Stick gelesen wurde; Trigger, Start und Steuerkreuz werden jetzt richtig erkannt

## [0.9.0] – 2026-10-12

### Hinzugefügt
- **Übungsfahrt in der Stadt**: offene Stadt von 1 × 1 km zum freien Herumfahren, ohne Rennen und ohne Zeitdruck – gedacht zum Kennenlernen von Tastatur und Gamepad
  - Strassenraster mit zweispurigen Strassen, Zebrastreifen, Trottoirs, Einfamilienhäusern, Geschäften, Hochhäusern, Parks, fünf Parkplätzen und einem Übungsplatz mit Pylonen-Slalom und -Kreis
  - Gärten und Innenhöfe sind befahrbar: Jedes Gebäude hat eine eigene Kollision, nur die Stadt selbst ist von einer Mauer umgeben
  - Aufgaben: **Frei fahren**, **Sterne sammeln** (Stern auf Lichtsäule, Richtungspfeil und Distanz) oder **Einparken** (leuchtendes Parkfeld, vorwärts oder rückwärts; das nächste Feld liegt meist auf einem anderen Parkplatz)
  - Langsamer **Verkehr** (aus / wenig / mehr): Autos fahren rechts, warten an Kreuzungen und halten Abstand, auch zu den Spielern
  - 1 oder 2 Spieler (Splitscreen), Stadtkarte mit Ziel, **Steuerungshilfe** mit Tasten bzw. Gamepad-Knöpfen, die beim Drücken aufleuchten (`H` blendet sie aus)
  - Pause-Menü mit „Auto zum Start“
- Neue Fahrzeugklasse **Stadt** mit gemütlichen Alltagsautos (Spitze ca. 65 km/h): **Familienauto**, **Taxi**, **Polizeiauto**, **Feuerwehr**; dazu der Formelwagen **Kaito ZX** (ca. 90 km/h) für Fortgeschrittene
- Neue CC0-Modelle aus dem Kenney Car Kit: `sedan`, `taxi`, `police`, `firetruck`, `van`, `delivery`

### Geändert
- Die Fahrphysik ist in einen gemeinsamen Kern (`driveCar`) und den Streckenrand bzw. die Stadt-Kollision aufgeteilt
- Die Verfolgerkamera rückt bei grossen Fahrzeugen weiter weg, die Stossstangenkamera sitzt vorne am Auto

## [0.8.1] – 2026-10-12

### Hinzugefügt
- Gamepad: Auch der rechte Stick lenkt (es zählt der weiter ausgelenkte Stick)

## [0.8.0] – 2026-10-12

### Hinzugefügt
- Gamepad: Steuerkreuz lenkt, Y/△ wechselt die Kamera, Start pausiert
- PS3-Controller (DualShock 3) auch ohne Standard-Mapping des Browsers (Firefox unter Linux); Hinweis zu DsHidMini für Windows 11

### Behoben
- Gamepads werden nach Anschlussreihenfolge den Spielern zugeordnet; reine Sensor-Geräte (z. B. „Motion Sensors“ des PS3-Controllers unter Linux) belegen keinen Platz mehr

## [0.7.0] – 2026-10-12

### Hinzugefügt
- **Micro-Klasse** im Stil von *Micro Machines*: Spielzeugautos im Massstab ~1:100 auf einem riesigen Frühstückstisch
  - **Frühstückstisch** (~0,9 km): Haarnadeln um Müslischale und Schneidbrett, S-Kurve, Strohhalme als Banden, verstreute Cornflakes und Krümel; rundherum Küche mit Fliesenboden, Wänden und Arbeitsplatte
  - Autos: **Mini-Blitz**, **Taschen-Flitzer**, **Zwergrakete** – spritzig, wendig, mit hohem, surrendem Motorklang
- **Vogelperspektive** als vierte Kamera (feste Ausrichtung, blickt in Fahrtrichtung voraus); auf Micro-Strecken voreingestellt, sonst per Kamerataste wählbar
- Micro-Auto wird pro Spieler gemerkt; Lobby und Server wählen automatisch Autos der passenden Klasse
- Neue CC0-Assets: Kenney Food Kit, ambientCG Wood049

### Geändert
- Der Menü-Hintergrund zeigt das Auto der Klasse der gewählten Strecke

## [0.6.0] – 2026-10-11

### Hinzugefügt
- **Offroad-Klasse** mit eigenen Strecken und Autos (getrennt von den Strassenwagen, auch für die KI)
  - **Canyon Run** (Wüste, ~2,6 km): Schotter- und Sandpiste durch eine rote Schlucht, 3 Sprünge (einer über ein trockenes Flussbett), Felsbogen
  - **Waldtrail** (Wald, ~2,8 km): Waldweg über Kuppen, 2 Schlammlöcher, Furt, Sprung über den Bach, Holzzäune, Camp
  - Autos: **Bergziege 4x4**, **Baron V8**, **Sahara Raider** (Kenney Car Kit: SUV, Luxus-SUV, Pickup)
- **Sprünge**: echte Flugphase mit Schwerkraft, Landung (harte Landungen kosten Tempo), Fahrzeug neigt sich entlang der Flugbahn, Meldung „SPRUNG! x,x s“
- **Untergründe** Asphalt, Schotter, Sand, Schlamm und Wasser mit eigenem Grip und Rollwiderstand; Offroad-Autos leiden nur halb so stark
- Optische Federung (Nachschwingen nach Landungen, Rütteln auf losem Untergrund), Staub-, Schlamm- und Wasserpartikel, Schottergeräusch
- Autoauswahl je nach Streckenklasse (Strassen- und Offroad-Auto werden pro Spieler gemerkt); im Netzwerk wählt man das Auto in der Lobby, der Server korrigiert unpassende Klassen
- Neue CC0-Assets: Kenney (SUVs, Pickup, Kakteen, Klippen, Baumstämme, Pilze, Zelt, Lagerfeuer, Zaun) und ambientCG (Ground106, Ground037, Ground071, Ground093C, Rock029, Ground097)
- Tests: Sprünge (abheben, landen, langsam bleibt am Boden), Schlamm bremst, Klassen; Strassenstrecken bleiben ohne Flugphasen

## [0.5.0] – 2026-10-11

### Hinzugefügt
- Netzwerkspiel: Der Host kann ein laufendes Rennen für alle abbrechen – im Pause-Menü (Esc) und in der Lobby, mit Bestätigung per zweitem Klick. Alle Spieler kehren in die Lobby zurück und sehen, wer abgebrochen hat; abgebrochene Rennen zählen nicht für die Rangliste.

### Geändert
- Im Netzwerk-Pausemenü heisst „Rennen verlassen“ jetzt „Netzwerkspiel verlassen“ (verlässt Rennen und Lobby)

## [0.4.0] – 2026-10-10

### Hinzugefügt
- **Permanente Rangliste** im Hauptmenü: Fahrer, Auto, Strecke, beste Runde, Rennzeit (mit Rundenzahl), Modus und Datum
  - Wertung pro Strecke nach bester Runde oder nach Rennzeit (je Rundenzahl), Top 50, Medaillen für die ersten drei
  - Einzel- und Splitscreen-Rennen werden vom Client gemeldet, Netzwerkrennen speichert der Server direkt
  - Ergebnisbildschirm zeigt den erreichten Platz in den Rundenrekorden und einen Button zur Rangliste
  - Plausibilitätsprüfung (bekannte Strecke/Auto, physikalisch mögliche Zeiten, Namen ohne Markup)
- Server-API `GET/POST /api/leaderboard`, Speicherung atomar in `data/leaderboard.json`
- Docker: `./data` wird als Volume eingebunden, die Rangliste übersteht Neustarts und Updates

### Geändert
- `data/leaderboard.json` ist git-ignoriert; im Repo liegt nur die leere Vorlage `data/leaderboard.template.json`

## [0.3.0] – 2026-10-10

### Hinzugefügt
- Neue Strecke **Downtown** (Stadtkurs, ~2 km): 90°-Ecken, Schikane, Unterführung, Häuserschluchten aus dem Kenney City Kit (Commercial), Gehsteige, Strassenlaternen
- Neue Strecke **Speedway** (Superspeedway-Oval, ~5,5 km, 18 m breit): Steilkurven mit Übergangsbögen, fast permanent Vollgas, Tribünen mit Publikum, Fangzaun und Flutlichtmasten
- Konfigurierbare Kurvenüberhöhung pro Strecke; Überhöhung erhöht den Grip (Physik und KI)
- Tests: Speedway ist mit jedem Auto bei Endgeschwindigkeit fahrbar, Vollgas-Runde ohne Wandkontakt
- Entwickler-Ansicht `?view=<strecke>@<meter>` zum Begutachten der Strecke
- Credits: Link zum GitHub-Repo, „Created by Adrian S. and Anthropic Claude“, Versionsnummer nach SemVer

### Behoben
- Nach den Lawinengalerien (Alpenpass, Küstenstrasse) versperrte eine schräge, durchfahrbare Wand die halbe Fahrbahn

## [0.2.0] – 2026-10-10

### Hinzugefügt
- CC0-3D-Modelle: Autos aus dem Kenney **Car Kit**, Bäume, Felsen und Büsche aus dem Kenney **Nature Kit**, Häuser aus dem Kenney **City Kit (Suburban)**
- CC0-Texturen von **ambientCG** für Asphalt, Bankett (Kies), Mauern und Galerie (Beton) sowie das Gelände
- Gelände-Shader, der Gras, Fels, Schnee bzw. Sand und Kies nach Höhe und Steigung mischt
- Umlackierung der Kenney-Autos in die Fahrzeugfarbe (Varianten für doppelte Modelle)
- Ladebildschirm mit Fortschrittsbalken, Credits-Bildschirm, Versionsanzeige im Menü
- `npm run assets` lädt alle Asset-Pakete und extrahiert nur die benötigten Dateien nach `client/public/cc0/`
- Server liefert `.glb`- und `.jpg`-Dateien mit korrektem MIME-Typ aus

### Geändert
- Fahrzeugbeschreibungen passend zu den neuen Modellen (Sportcoupé, Prototyp, Formelwagen, Hot Hatch)
- Fehlen die Assets, fällt das Spiel automatisch auf die prozedurale Grafik aus Version 0.1.0 zurück

## [0.1.0] – 2026-10-10

### Hinzugefügt
- Erste spielbare Version: Low-Poly-Arcade-Racer im Browser (Three.js), inspiriert von *Need for Speed II SE*
- Strecken *Alpenpass* und *Küstenstrasse*, 4 Autos, KI-Gegner in drei Stärken
- Splitscreen für 2 Spieler an einer Tastatur, Gamepad-Unterstützung
- LAN-Multiplayer über WebSocket (bis 8 Autos), mit Splitscreen kombinierbar
- HUD mit Minimap, synthetischer Sound, 3 Kameras
- Docker-Image und docker-compose (Port 8090)

[Unreleased]: https://github.com/defendeggu/spidi-race/compare/v2.12.0...HEAD
[2.12.0]: https://github.com/defendeggu/spidi-race/compare/v2.11.0...v2.12.0
[2.11.0]: https://github.com/defendeggu/spidi-race/compare/v2.10.0...v2.11.0
[2.10.0]: https://github.com/defendeggu/spidi-race/compare/v2.9.0...v2.10.0
[1.9.3]: https://github.com/defendeggu/spidi-race/compare/v1.9.2...v1.9.3
[1.9.2]: https://github.com/defendeggu/spidi-race/compare/v1.9.1...v1.9.2
[1.9.1]: https://github.com/defendeggu/spidi-race/compare/v1.9.0...v1.9.1
[1.9.0]: https://github.com/defendeggu/spidi-race/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/defendeggu/spidi-race/compare/v1.7.0...v1.8.0
[1.7.0]: https://github.com/defendeggu/spidi-race/compare/v1.4.1...v1.7.0
[1.4.1]: https://github.com/defendeggu/spidi-race/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/defendeggu/spidi-race/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/defendeggu/spidi-race/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/defendeggu/spidi-race/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/defendeggu/spidi-race/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/defendeggu/spidi-race/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/defendeggu/spidi-race/compare/v0.19.0...v1.0.0
[0.19.0]: https://github.com/defendeggu/spidi-race/compare/v0.18.0...v0.19.0
[0.18.0]: https://github.com/defendeggu/spidi-race/compare/v0.17.0...v0.18.0
[0.17.0]: https://github.com/defendeggu/spidi-race/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/defendeggu/spidi-race/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/defendeggu/spidi-race/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/defendeggu/spidi-race/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/defendeggu/spidi-race/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/defendeggu/spidi-race/compare/v0.11.2...v0.12.0
[0.11.2]: https://github.com/defendeggu/spidi-race/compare/v0.11.1...v0.11.2
[0.11.1]: https://github.com/defendeggu/spidi-race/compare/v0.11.0...v0.11.1
[0.11.0]: https://github.com/defendeggu/spidi-race/compare/v0.10.1...v0.11.0
[0.10.1]: https://github.com/defendeggu/spidi-race/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/defendeggu/spidi-race/compare/v0.9.1...v0.10.0
[0.9.1]: https://github.com/defendeggu/spidi-race/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/defendeggu/spidi-race/compare/v0.8.1...v0.9.0
[0.8.1]: https://github.com/defendeggu/spidi-race/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/defendeggu/spidi-race/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/defendeggu/spidi-race/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/defendeggu/spidi-race/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/defendeggu/spidi-race/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/defendeggu/spidi-race/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/defendeggu/spidi-race/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/defendeggu/spidi-race/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/defendeggu/spidi-race/releases/tag/v0.1.0
