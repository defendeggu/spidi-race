# Spidi Race 🏁

![Version](https://img.shields.io/badge/version-2.12.0-ffcc00)
![Lizenz Code](https://img.shields.io/badge/code-MIT-blue)
![Lizenz Assets](https://img.shields.io/badge/assets-CC0-green)
![Docker](https://img.shields.io/badge/docker-ready-2496ED)
![Windows](https://img.shields.io/badge/windows-app-0078D4)

Ein Arcade-Rennspiel für den Browser, als Windows-App oder als Android-App im Geist von 90er-Jahren Arcade Racing Games: Alpenpässe, Küstenstrassen, Stadtkurs, Superspeedway, Offroad-Pisten mit Sprüngen und ein Frühstückstisch im Micro-Machines-Stil, Splitscreen am selben Rechner und Rennen im Heimnetz. Dazu kommt eine offene Übungsstadt, in der Kinder ohne Rennstress das Fahren mit Tastatur oder Gamepad lernen. Gerendert wird mit Three.js, Autos, Karts, Züge, Schiffe, Menschen, Häuser, Industriehallen, Friedhof, Skaterpark, Bäume und Felsen sind eigene Low-Poly-Modelle, die übrigen Modelle und Texturen stammen aus CC0-Paketen von Kenney und ambientCG.

![Hauptmenü](docs/menu.jpg)

| Küstenstrasse | Downtown |
|---|---|
| ![Küstenstrasse](docs/kuestenstrasse.jpg) | ![Downtown](docs/downtown.jpg) |
| **Speedway** | **Splitscreen** |
| ![Speedway](docs/speedway-steilkurve.jpg) | ![Splitscreen](docs/splitscreen-4.jpg) |
| **Canyon Run (Offroad)** | **Waldtrail (Offroad)** |
| ![Canyon Run](docs/canyon.jpg) | ![Waldtrail](docs/waldtrail.jpg) |
| **Frühstückstisch (Micro)** | **Übungsfahrt in der Stadt** |
| ![Frühstückstisch](docs/fruehstueck.jpg) | ![Übungsstadt](docs/uebungsstadt.jpg) |
| **Kart-Rennen mit Items** | **Kart-Battle in der Stadt** |
| ![Kart-Rennen](docs/kart.jpg) | ![Kart-Battle](docs/battle.jpg) |
| **Flughafen (Autorennen)** | **Flughafen Kart** |
| ![Flughafen](docs/flughafen.jpg) | ![Flughafen Kart](docs/flughafen-kart.jpg) |
| **Lauberhorn (Offroad)** | **Lauberhorn: Wengernalpbahn** |
| ![Lauberhorn](docs/lauberhorn.jpg) | ![Unterführung der Wengernalpbahn](docs/lauberhorn-bahn.jpg) |

Eigene Modelle: Roki, Steinbock DC, Weltenbummler, Toro Fulmine, Wohnwagen und Flugzeug.

![Eigene Fahrzeuge](docs/fahrzeuge.jpg)

Dazu die Alltagsautos im Verkehr, auf den Parkplätzen und im Rennen:

![Strassenautos](docs/strassenautos.jpg)

Und die Häuser in der Übungsstadt und an den Strecken:

![Einfamilienhäuser](docs/haeuser.jpg)

## Inhalt

- [Features](#features)
- [Windows-App](#windows-app)
- [Android-App](#android-app)
- [Schnellstart mit Docker](#schnellstart-mit-docker)
- [Steuerung](#steuerung)
- [Kart-Rennen mit Items](#kart-rennen-mit-items)
- [Übungsfahrt in der Stadt](#übungsfahrt-in-der-stadt)
- [Netzwerkspiel](#netzwerkspiel)
- [Fahrer](#fahrer)
- [Rangliste](#rangliste)
- [Entwicklung](#entwicklung)
- [Grafik-Assets](#grafik-assets)
- [Architektur](#architektur)
- [Versionierung](#versionierung)
- [Lizenz und Credits](#lizenz-und-credits)

## Features

- **10 Strecken** in drei Klassen

  | Strecke | Klasse | Modus | Länge | Charakter |
  |---|---|---|---|---|
  | Alpenpass | Strasse | Auto + Kart | 2,5 km | Serpentinen, Lawinengalerie, Schneeberge, bunte Chalets und Fachwerkdorf |
  | Küstenstrasse | Strasse | Auto + Kart | 2,9 km | Buntes Fischerdorf, Klippen, Palmen, Leuchtturm, Boote |
  | Downtown | Strasse | Auto + Kart | 2,0 km | Stadtkurs: 90°-Ecken, Schikane, Unterführung, bunte Geschäfts-, Backstein- und Hochhäuser |
  | Speedway | Strasse | Auto + Kart | 5,5 km | Superspeedway-Oval mit Steilkurven und Fahrerlager: fast permanent Vollgas, über 280 km/h Schnitt |
  | Canyon Run | Offroad | Auto + Kart | 2,6 km | Schotter und Sand in einer roten Schlucht, 3 Sprünge, einer über ein Flussbett |
  | Waldtrail | Offroad | Auto + Kart | 2,8 km | Waldweg, Kuppen, Schlammlöcher, Furt, Sprung über den Bach |
  | Frühstückstisch | Micro | Auto | 0,9 km | Spielzeugautos auf dem Küchentisch: Müslischale, Kaffeetasse, Croissant, Strohhalme als Banden |
  | Flughafen | Strasse | nur Auto | 5,2 km | Nach dem Luftbild des Zürcher Flughafens: lange Gerade auf der Schräg-Piste 14/32, Rollweg über die Querpiste, Haken ins Vorfeld vor den Docks, Schleife über die Hauptpiste, Parallelrollweg, Haarnadel am Pistenende; startende Flugzeuge |
  | Flughafen Kart | Strasse | nur Kart | 3,4 km | Kurze Pistengerade, dann Rollwege und Vorfeld: schneller Bogen, Schikane, S-Kurven, Haarnadel am Tower, Hangars |
  | Lauberhorn | Offroad | nur Auto | 3,8 km | Von A nach B: die Weltcup-Abfahrt aus Spidi Ski verkehrt herum, 1000 Höhenmeter hinauf im Schnee, 26 Tore (verpasst: +2 s; wer hineinfährt, wirft sie um), 4 Sprünge, Fortschrittsbalken mit den Streckenabschnitten, Unterführung der Wengernalpbahn, Brücke im Brüggli-S |

- **24 Fahrzeuge** mit eigenen Fahrwerten, je nach Streckenklasse bzw. Modus:

  | Auto | Klasse | Modell | Stärke |
  |---|---|---|---|
  | Falcone Strada | Strasse | Sportcoupé | ausgewogen |
  | Sturmvogel RS | Strasse | Prototyp | Höchstgeschwindigkeit, Raketensprung (`F`, Gamepad △ / Y) |
  | Kaito ZX | Strasse | Formelwagen | Kurven |
  | Brutale V10 | Strasse | Hot Hatch | Beschleunigung |
  | Toro Fulmine | Strasse | V12-Supersportwagen | Höchstgeschwindigkeit, Beschleunigung |
  | Weltenbummler | Strasse | Camper in Nardograu mit Aufstelldach und Markise | gemütlich, Raketensprung mit Fassrolle (`F`, Gamepad △ / Y) – auch mitten im Sprung über eine Rampe |
  | Bergziege 4x4 | Offroad | Geländewagen | wendig, viel Grip |
  | Baron V8 | Offroad | Luxus-SUV | schnell, schwer |
  | Sahara Raider | Offroad | Pickup | Beschleunigung |
  | Steinbock DC | Offroad | Doppelkabinen-Pickup | robust, viel Grip, Raketensprung |
  | Roki | Offroad | Höhergelegter Geländewagen, rot mit weissem Hochdach, Schnorchel, Seilwinde, Sandblechen, Dachträger, Heckleiter und Reserverad am Heck | Beschleunigung (wie Sahara Raider), Raketensprung |
  | Mini-Blitz | Micro | Spielzeug-Rennwagen | Höchstgeschwindigkeit |
  | Taschen-Flitzer | Micro | Spielzeug-Hatchback | wendig, Beschleunigung |
  | Zwergrakete | Micro | Spielzeug-Prototyp | ausgewogen |
  | Familienauto | Stadt | Limousine | gemütlich, für die Übungsfahrt |
  | Taxi | Stadt | Taxi | gemütlich, Originallackierung |
  | Polizeiauto | Stadt | Streifenwagen | gemütlich, Originallackierung |
  | Feuerwehr | Stadt | Feuerwehrauto | gross, etwas langsamer |
  | Kaito ZX | Stadt | Formelwagen | schneller, für Fortgeschrittene |
  | alle Strassen- und Offroad-Autos | Stadt | Stadt-Varianten | gezähmt auf ca. 65–85 km/h; Weltenbummler (80 km/h), Sturmvogel, Steinbock und Roki mit Raketensprung |
  | Oobi, Oodi, Ooli, Oopi, Oozi | Kart | Eigene Karts mit Helm-Fahrern, jedes mit eigener Form und Startnummer | Allrounder, Beschleunigung, Kurven, Spitze, Gewicht |

- **Kart-Rennen mit Items** auf allen Strassen- und Offroad-Strecken ausser dem Lauberhorn (auf dem Flughafen mit eigener Kartstrecke) und **Kart-Battle** in der Übungsstadt (3 Ballons, Bots): ?-Boxen, Blaster, Zielsucher, Minen, Turbo und Schild, Drift-Boost, KI-Karts mit Items, siehe [unten](#kart-rennen-mit-items)
- **Übungsfahrt**: eine offene Stadt von 1 × 1 km ohne Rennen, mit 4 Alltagsautos und einem Formelwagen, Aufgaben (Sterne sammeln, Einparken) und langsamem Verkehr, siehe [unten](#übungsfahrt-in-der-stadt)
- **Offroad**: echte Sprünge mit Flugphase, Untergründe Schotter, Sand, Schlamm und Wasser mit eigenem Grip, Federung, Staub- und Schlammpartikel
- **Micro**: Spielzeugautos im Massstab 1:100 auf einem Frühstückstisch, gefahren aus der Vogelperspektive wie bei *Micro Machines*
- **KI-Gegner**: 0 bis 7, in den Stärken Leicht, Mittel und Schwer
- **Splitscreen** für 2 bis 4 Spieler in allen Spielarten (Autorennen, Kart-Rennen, Kart-Battle, Übungsstadt): zwei an der Tastatur, weitere mit Gamepads, oder alle mit Gamepads
- **LAN-Multiplayer** mit bis zu 8 Autos, auch zusammen mit Splitscreen
- **Fahrer mit Fahrtenbuch**: Profile mit Farbe, Fahrzeugen, Rennen, Podestplätzen und schnellsten Runden, auf allen Geräten gleich
- **Permanente Rangliste** pro Strecke (beste Runde oder Rennzeit), aufrufbar im Hauptmenü
- **HUD** mit Platzierung, Runden- und Bestzeiten, Tacho, Drehzahl und Minimap
- **Arcade-Fahrphysik** mit Drift, Handbremse, Automatikgetriebe, Steigungen und Abprall an Leitplanken
- **Sound**: Motor, Reifenquietschen und Crash werden live mit WebAudio erzeugt
- **4 Kameras**: Verfolger, Verfolger weit, Stossstange und Vogelperspektive (auf Micro-Strecken voreingestellt)

## Windows-App

Für Windows gibt es Spidi Race auch als normale App mit Installer: Spiel und Server laufen in einem eigenen Fenster, ohne Docker und ohne Browser.

1. Bei den [Releases](https://github.com/defendeggu/spidi-race/releases) die Datei `Spidi-Race-Setup-<Version>.exe` herunterladen und starten.
2. Windows SmartScreen meldet beim ersten Mal „Der Computer wurde durch Windows geschützt“, weil der Installer nicht kostenpflichtig signiert ist: **Weitere Informationen → Trotzdem ausführen**.
3. Installationsordner wählen, fertig. Spidi Race steht danach im Startmenü und auf dem Desktop.

- `F11` schaltet den Vollbildmodus ein und aus. Gamepads funktionieren wie im Browser.
- **Netzwerkspiel:** Die App ist gleich auch der Server. Beim ersten Start fragt die Windows-Firewall, ob Spidi Race im Netzwerk erreichbar sein darf – für das Heimnetz (privates Netzwerk) zulassen. Die Lobby zeigt die Adresse, die die Mitspieler im Browser öffnen (oder sie starten die App selbst und öffnen die Adresse über den Browser). Ist Port 8090 schon belegt, nimmt die App einen freien Port.
- Die **Rangliste**, die Fahrer und die Einstellungen liegen unter `%APPDATA%\Spidi Race` und bleiben bei Updates und beim Deinstallieren erhalten.
- **Update:** Hauptmenü → **Credits** → **Nach Update suchen**. Gibt es eine neue Version, lädt sie ein zweiter Klick, prüft die Prüfsumme und installiert sie, danach startet das Spiel neu. Von selbst sucht oder installiert die App nichts. Alternativ die neue Setup-Datei herunterladen und drüber installieren.

Gebaut wird der Installer automatisch von GitHub Actions auf einem Windows-Rechner, sobald eine neue Version getaggt wird. Selbst bauen und lokal ausprobieren: siehe [Entwicklung](#entwicklung).

## Android-App

Für Handys und Tablets ab Android 8 gibt es Spidi Race als APK. Einzelrennen, Karts, Splitscreen und die Übungsstadt laufen ohne Server und ohne Internet. Die APK liegt ab Version 2.5.0 bei jedem Release.

![Android-App mit Touch-Steuerung](docs/android.jpg)

1. Bei den [Releases](https://github.com/defendeggu/spidi-race/releases) die Datei `Spidi-Race-<Version>.apk` auf dem Gerät herunterladen und öffnen.
2. Android fragt beim ersten Mal, ob der Browser Apps installieren darf: erlauben und die Installation bestätigen.

- Gelenkt wird mit den Knöpfen auf dem Bildschirm oder mit einem Gamepad. Die **Zurück-Taste** pausiert das Spiel und führt in den Menüs zurück.
- **Netzwerkspiel:** Die App ist selbst kein Server. Unter **Netzwerkspiel** die Adresse eines Spidi-Race-Servers im Heimnetz eingeben (Docker oder [Windows-App](#windows-app), mindestens Version 2.5.0).
- Die **Rangliste**, die Fahrer und die Einstellungen liegen auf dem Gerät. Netzwerkrennen stehen in der Rangliste des Servers.
- **Update:** Hauptmenü → **Credits** → **Nach Update suchen**. Der Browser lädt die neue APK, Android fragt vor der Installation nach. Von selbst sucht die App nichts.

## Schnellstart mit Docker

```bash
git clone https://github.com/defendeggu/spidi-race.git
cd spidi-race
docker compose up -d
```

Das holt das fertige Image von GitHub (für PC und Raspberry Pi, amd64 und arm64). Selbst bauen: `docker compose up -d --build`.

Danach im Browser **http://localhost:8090** öffnen.

| Einstellung | Wert |
|---|---|
| Port im Container | 8090 |
| Anderer Host-Port | `SPIDI_PORT=9000 docker compose up -d` |
| Anderes Image | `SPIDI_IMAGE=…` (Standard: `ghcr.io/defendeggu/spidi-race:latest`) |
| Nur Heimnetz | an. `LAN_ONLY=off` bedient auch Besucher aus dem Internet |
| Spidi Hub (freiwillig) | `SPIDI_HUB_URL` und `SPIDI_HUB_KEY` in der `.env`: Der Server meldet das Fahrtenbuch an den [Spidi Hub](https://github.com/defendeggu/spidi-kit) und holt Extras fürs Kart. Leer (Standard) läuft das Spiel für sich allein, mit `LAN_ONLY=off` bleibt der Hub aus |
| Healthcheck | `GET /health` |
| Rangliste, Fahrer | `./data/leaderboard.json` und `./data/profiles.json` (als Volume eingebunden) |

Das Image ist zweistufig aufgebaut (Node 24). Beim Build laufen die Tests und der Produktionsbuild. Zur Laufzeit braucht das Image nur Node, ohne `node_modules`. Die Assets liegen im Repo, der Build braucht also kein Internet ausser für npm.

### Update-Knopf für Docker

**Update aus den Credits** (Linux mit systemd, in allen Spidi-Spielen gleich): Der Container darf sich nicht selbst ersetzen und bekommt
keinen Zugriff auf Docker. Das macht ein kleiner Helfer auf dem Host, einmal einrichten:

```bash
scripts/update-docker.sh install   # legt Port und Passwort in .env ab und richtet einen Dienst des Benutzers ein
docker compose up -d               # der Server lernt das Passwort (UPDATE_PASSWORD in .env)
```

Danach fragt **Nach Update suchen** nach dem Passwort. Der Helfer holt das neueste Release von GitHub mit seinem
fertigen Image und startet den Server neu.
Startet die neue Version nicht, läuft die alte weiter. Nach zehn falschen Passwörtern ist der Knopf eine Viertelstunde gesperrt.
Ohne Passwort oder ohne Helfer zeigt er nur, ob es eine neue Version gibt. `scripts/update-docker.sh run` aktualisiert von der
Kommandozeile, `… uninstall` entfernt den Helfer. Das Passwort geht im Heimnetz unverschlüsselt über die Leitung, nimm also keines,
das du auch anderswo brauchst. Der Arbeitsordner selbst bleibt auf seinem Stand; vor einem Build von Hand `git pull`.

Wer den Knopf schon bis 2.12.0 mit `scripts/docker-update.sh setup` eingerichtet hat: einmal `git pull`, dann die zwei Befehle oben. Das
neue Passwort steht in `.env`, der alte Helfer wird dabei ersetzt. Ohne Helfer geht es immer mit `git pull && docker compose pull && docker compose up -d`.

**Sicherheit und Betrieb**
- Der Container läuft als Benutzer `node`, mit schreibgeschütztem Dateisystem (nur `./data` ist beschreibbar), ohne Linux-Capabilities und mit höchstens 512 MB Speicher (`docker-compose.yml`). Der Ordner `./data` muss für die Benutzer-ID 1000 beschreibbar sein.
- **Nur im Heimnetz:** Der Server antwortet nur Geräten mit privater Adresse (`192.168.…`, `10.…`, `172.16.…` bis `172.31.…`) und IPv6-Geräten im gleichen Netz. Besucher aus dem Internet bekommen eine Absage (403), auch über einen Reverse-Proxy oder Tunnel, der ihre Adresse in `X-Forwarded-For` mitgibt.
- Wer das Spiel trotzdem im Internet anbieten will, setzt `LAN_ONLY=off` und einen Reverse-Proxy mit TLS davor (z. B. Caddy). Der Server hat keine Anmeldung.
- Der Server prüft alle Netzwerknachrichten, begrenzt die Bewegung der Autos auf das, was das Auto fahren kann, nimmt WebSocket-Verbindungen nur von der eigenen Seite an (Origin-Prüfung) und trennt stumme Verbindungen nach etwa 30 s.
- Statische Dateien kommen mit ETag, gzip und Sicherheits-Headern (u. a. Content-Security-Policy).

## Steuerung

| Aktion | Spieler 1 | Spieler 2 |
|---|---|---|
| Gas / Bremse / Rückwärts | `W` / `S` | `↑` / `↓` |
| Lenken | `A` / `D` | `←` / `→` |
| Handbremse | `Leertaste` | `Strg rechts` / `Shift rechts` / `Num 0` |
| Kamera wechseln | `C` | `Enter` / `.` |
| Pause | `Esc` | |
| Item benutzen (Kart-Rennen) | `E` | `Ende` / `-` / `Num 1` |
| Steuerungshilfe ein/aus (Übungsfahrt) | `H` | |
| Ton an/aus | `M` | |

Die Lautstärke (Aus, Leise, Normal, Laut) lässt sich im Hauptmenü und in der Pause einstellen. Wechselt man den Tab oder die App, pausiert das Spiel; im Netzwerkspiel verstummt nur der Ton.

- Im Einzelspieler funktionieren WASD und die Pfeiltasten gleichzeitig.
- Gamepads werden automatisch verteilt, im Menü vor dem Start lässt sich das pro Spieler umstellen (**Steuerung**: Auto, WASD, Pfeiltasten, Gamepad 1–4):
  - zu zweit: jeder eine Tastaturhälfte und dazu ein Gamepad, sofern angeschlossen
  - zu dritt und zu viert: jeder ein Gamepad; reichen sie nicht, übernehmen die ersten Spieler die Tastatur (WASD, dann Pfeiltasten)
  - Browser erkennen ein Gamepad erst, wenn darauf eine Taste gedrückt wurde
  - fällt ein Gamepad während des Spiels aus, pausiert das Spiel; die anderen behalten ihre Geräte

  | Aktion | Xbox / Standard-Gamepad | PlayStation (PS3, PS4, PS5, Logitech Chillstream) |
  |---|---|---|
  | Gas | RT oder A | R2 oder ✕ |
  | Bremse / Rückwärts | LT oder B | L2 oder ○ |
  | Lenken | linker oder rechter Stick, Steuerkreuz | linker oder rechter Stick, Steuerkreuz |
  | Handbremse | X oder RB | □ oder R1 |
  | Kamera wechseln | Back oder Steuerkreuz ↑ | Select oder Steuerkreuz ↑ |
  | Pause | Start | Start |
  | Raketensprung (Weltenbummler) | Y | △ |
  | Item benutzen (Kart-Rennen) | Y | △ |

  Unter **Steuerung → Gas am Gamepad** lässt sich das Gas auch auf einen Stick legen: *Rechter Stick* (hoch = Gas, runter = Bremse / Rückwärts, gelenkt wird nur mit dem linken Stick) oder *Linker Stick* (Lenken und Gas mit einem Stick). Trigger und Tasten funktionieren in jeder Einstellung weiter.

  Erkannt werden sowohl Gamepads mit Standard-Belegung als auch die rohe Linux-Belegung, die Firefox für manche Controller meldet (Xbox-Controller mit Triggern als Achsen, DualShock 3), ausserdem die Logitech-Belegung des Chillstream.
- **PS3-Controller:** Unter Linux per USB oder Bluetooth direkt nutzbar (Treiber `hid-sony` ist im Kernel), in Chrome und Firefox. Unter Windows 11 gibt es keinen eingebauten Treiber: [DsHidMini](https://github.com/nefarius/DsHidMini) installieren und den Controller im *XInput*-Modus betreiben, dann erscheint er als Xbox-Controller. Den Browser erkennt das Gamepad erst nach dem ersten Tastendruck.
- **Logitech Chillstream:** wie ein PS3-Controller gebaut und gleich belegt (✕ Gas, ○ Bremse, □ Handbremse, Select Kamera, △ Raketensprung bzw. Item). Er braucht keinen Treiber (Linux und Windows), wird in Chrome und Firefox erkannt und zeigt in der Steuerungshilfe die PlayStation-Symbole.
- Viele Tastaturen erkennen nur eine begrenzte Zahl gleichzeitig gedrückter Tasten. Gehen im Splitscreen Eingaben verloren, hilft ein Gamepad für einen der Spieler an der Tastatur.
- **Smartphone und Tablet (Touch):** Im Spiel erscheinen Bildschirm-Knöpfe für Spieler 1 – links ein Lenkfeld (Daumen auflegen und seitlich ziehen), rechts **Gas**, **Bremse** und **Drift**, in den Kart-Modi **Item**, oben Kamera und Pause. Am besten quer halten; das Spiel wechselt beim Start in den Vollbildmodus. Auf Touch-Geräten rechnet die Grafik mit geringerer Auflösung und ohne Kantenglättung, damit es flüssig läuft.
- **Grafik:** Unten im Hauptmenü lässt sich die Grafik auf **Auto**, **Hoch** oder **Niedrig** stellen. Bäume, Felsen und Häuser werfen in jeder Stufe Schatten. Hoch zeigt dazu bewegte Schatten von Autos und Menschen, Wolken, Wellen und Spiegelungen. Niedrig lässt sie weg und rechnet ohne Kantenglättung und mit geringerer Auflösung – hilft auf älteren Laptops. Auto ist auf Handys und Tablets niedrig, sonst hoch. Beim Umschalten lädt die Seite kurz neu. Für Neigungssteuerung bräuchte es HTTPS; sie ist noch nicht eingebaut.

## Kart-Rennen mit Items

Hauptmenü → **Kart-Rennen mit Items**. Gefahren wird auf allen Strassen- und Offroad-Strecken (ausser dem Lauberhorn und dem Flughafen, der hat mit **Flughafen Kart** eine eigene kurvige Kartstrecke), allein oder zu zweit bis zu viert im Splitscreen, gegen bis zu 7 KI-Karts – oder im [Netzwerkspiel](#netzwerkspiel) mit allen im Haus.

| Was | Details |
|---|---|
| Karts | 5 eigene Karts mit unterschiedlicher Form, Farbe und Startnummer, ca. 120–135 km/h, mit Boost mehr, sehr wendig |
| ?-Boxen | drei Reihen pro Runde (bei 20 %, 55 % und 85 % der Strecke); jede Box gibt nach einer kurzen Roulette ein Item. Man kann bis zu 3 Items sammeln und setzt sie nacheinander ein (die gesammelten stehen klein neben dem Slot). Die Boxen sind nach 2 s wieder da |
| Vergabe | nach Platzierung: Vorne gibt es eher Minen und Blaster, hinten eher Turbo und Zielsucher |
| Blaster 🔫 | Schaumstoffpfeil geradeaus, prallt bis zu dreimal an der Leitplanke ab |
| Zielsucher 🎯 | verfolgt das Kart direkt vor dir |
| Mine 💣 | wird hinter dem Kart abgelegt |
| Turbo 🚀 | 1,5 s mehr Tempo |
| Schild 🛡️ | 5 s Schutz vor einem Treffer |
| Treffer | das Kart dreht sich einmal und verliert sein Tempo; danach ist es kurz unverwundbar |
| Drift-Boost | Handbremse + Lenken ab ca. 30 km/h: der Drift lädt in drei Stufen (blaue, orange, violette Funken), beim Loslassen gibt es einen Turbo. Beim Driftstart hüpft das Kart – so springt man über Minen |
| Rangliste | eigene Kart-Listen pro Strecke (Umschalter „Autos / Karts“ in der Rangliste) |

**Battle in der Stadt** (im Kart-Menü umschalten, oder im [Netzwerkspiel](#netzwerkspiel) mit bis zu 8 Karts): allein oder zu zweit bis zu viert im Splitscreen, dazu 0–4 Computer-Karts, die über das Strassenraster zu den Boxen fahren und Jagd auf die anderen machen. Jedes Kart hat 3 Ballons (Anzeige oben rechts), jeder Treffer kostet einen, wer ins Hafenbecken fällt, verliert alle. Wer zuletzt noch Ballons hat, gewinnt – spätestens nach 3 Minuten (sonst gewinnt, wer mehr Ballons hat). Die ?-Boxen stehen auf jeder zweiten Kreuzung, Projektile prallen an den Gebäuden ab.

Die Item-Logik (`shared/src/items.ts`) läuft ohne Browser und deterministisch; im Netzwerkspiel läuft sie auf dem Server.

## Übungsfahrt in der Stadt

Hauptmenü → **Übungsfahrt in der Stadt**. Gedacht für Kinder und alle, die erst einmal die Steuerung kennenlernen wollen: kein Rennen, keine Zeit, kein Gegner.

| Was | Details |
|---|---|
| Stadt | gut 1 × 1 km, Strassen alle 100 m mit zwei Spuren (Rechtsverkehr), Parkplätze und ein Übungsplatz mit Pylonen. Gärten und Innenhöfe sind befahrbar, aussen steht eine Mauer |
| Am Stadtrand | **Hafen** im Süden: Lagerhallen, Containerlager mit Stapeln bis drei hoch, Sattelschlepper und Parkfelder; der Kai hat **kein Geländer** – wer ins Wasser fährt, fällt hinein und die Fahrt ist zu Ende (im Duell gewinnt der andere). Im Wasser Frachter, Schlepper, Fischer- und Hausboote, Boote fahren durchs Becken · **Bahn** im Osten: zwei offene, befahrbare Gleise. Die S-Bahn kommt aus dem Südtunnel, hält am Backstein-Bahnhof, fährt über den nördlichen Grünstreifen zum **Flughafen-Bahnhof** (Kopfbahnhof zwischen Flughafen-Parkplatz und Terminal, Reisende laufen über einen Zebrastreifen zum Terminal) und zurück; der Güterzug pendelt ohne Pause zwischen Süd- und Nordtunnel, so fährt immer mindestens ein Zug. Züge schieben Autos beiseite, auf dem Schotter rüttelt es wie auf den Offroad-Strecken · **Flugplatz** im Westen: gerade Piste entlang dem Rand, Rollweg, Vorfeld mit Terminal, Fluggastbrücken, Frachthalle mit Containern und Tower, geparkte Flugzeuge. Ein Flugzeug rollt ständig über Rollweg und Vorfeldrand, ein anderes rollt zur Piste, hebt bei zwei Dritteln ab und steigt weg – dann kommt das nächste, jedes dritte ist ein A400M. Piste, Rollweg und Vorfeld sind befahrbar · **Offroad-Park** zwischen Flughafen und Hafen: Rundkurs mit Kicker, Tisch-Sprüngen, Sand, Schlamm, Wasserloch und Schikane, Felsen und Kakteen wie im Canyon |
| Quartiere | bunte Einfamilienhäuser, Geschäftsstrassen, Hochhauszone mit Plaza in der Mitte, **Backstein-Viertel**, **Altstadt** mit Fachwerkhäusern und Marktplatz, **Industriequartier** mit Wasserturm, drehendem Windrad und Containern, **Kraftwerk**, Parks, **zwei Supermärkte** direkt neben Parkplätzen, eine **Kirche mit Friedhof**, **Feuerwache und Polizeistation** mit ihren Fahrzeugen neben dem nördlichen Supermarkt, ein **Spital** in der Hochhauszone (Schilder an Fassade und Dach, Helikopterlandeplatz, Notfall-Anfahrt; zwei **Krankenwagen** fahren mit Blaulicht vor, warten unter dem Vordach und fahren wieder weg) und zwei befahrbare **Skaterparks** (einer davon neben dem Parkplatz des zweiten Supermarkts) mit Funbox, Kicker zum Springen, Halfpipe und Quarterpipe – schnelle Autos springen auch über die Kante der Quarterpipes. Wände und Dächer haben pro Gebäude eigene Farben |
| Leben | Der **Rettungshelikopter** pendelt zwischen dem Helipad am Flughafen und dem Dach des Spitals. **Fussgänger**: Frauen, Männer und Kinder in den Parks, Gärten und auf den Plätzen, Leute mit Hund oder Kinderwagen auf den Gehwegen, Einkäufer zwischen Parkplatz und Spidi-Markt, Reisende zwischen Flughafen-Bahnhof und Terminal, Polizisten an der Polizeistation, **Feuerwehrleute** mit Helm an der Feuerwache, Besucher und Ärzte beim Spital, Spaziergänger auf dem Friedhof, einige sitzen auf Bänken. Strassen queren sie nur auf Zebrastreifen. Kommt ein Auto zu nahe, springen sie zur Seite. Aus den Kühltürmen des Kraftwerks steigt Dampf |
| Anstand | Wer in den **Friedhof** fährt, bekommt eine rot blinkende Warnung mit Countdown: Nach 5 Sekunden ohne Hinausfahren ist die Fahrt vorbei. Wer **Fussgänger**, einen Hund oder einen Kinderwagen anfährt, bekommt eine Verwarnung, beim dritten Mal ist die Fahrt vorbei. Auch wer **ins Hafenbecken** fällt, scheidet aus. Solche Fahrten zählen nicht; im Duell und im Kart-Battle fahren die anderen weiter |
| Start | auf dem Übungsplatz (gelbe Startfelder) neben Slalom und Pylonenkreis |
| Autos | Familienauto, Taxi, Polizeiauto, Feuerwehr: gutmütig, viel Grip, Spitze ca. 65 km/h (Feuerwehr etwas langsamer). Kaito ZX: Formelwagen mit ca. 90 km/h für Fortgeschrittene. Dazu alle anderen Autos des Spiels in gezähmter Stadt-Version |
| Allein | Bei Sterne sammeln und Einparken wählt man **5, 10 oder 20 Ziele**. Nach einem Countdown läuft die Zeit, bis alle geschafft sind. Die Zeit kommt in die **Rangliste** („Stadt: Sterne“ bzw. „Stadt: Einparken“, getrennt nach Anzahl) |
| Duell | Zu zweit im Splitscreen mit Sternen oder Einparken: Start in **entgegengesetzten Ecken** der Stadt, beide jagen **dasselbe Ziel**, das ungefähr gleich weit (Strassenweg) von beiden entfernt erscheint. Wer zuerst dort ist, bekommt den Punkt. Nach **3 Minuten** gewinnt, wer mehr Punkte hat (kein Eintrag in der Rangliste). Scheidet einer aus, fährt der andere weiter und gewinnt. **Zu dritt und zu viert** startet jeder in einer eigenen Ecke (beim Einparken alle nebeneinander auf dem Übungsplatz), und es gewinnt der Beste, der noch dabei ist |
| Frei fahren | allein oder bis zu viert ohne Ziel und ohne Zeit |
| Wohnwagen | Auf dem Parkplatz beim Flughafen steht ein Wohnwagen. **Roki**, der weisse Pickup und der Camper kuppeln ihn an, wenn sie **rückwärts an die Deichsel** fahren. Mit Wohnwagen geht es etwas gemächlicher; beim Sprung über eine Rampe und beim Raketensprung **fliegt er mit**. Auf **demselben Parkfeld** anhalten, und er ist wieder abgekuppelt |
| Flachdächer | Wer springt, kann auf **Flachdächern** landen und darauf herumfahren: Supermarkt, Feuerwache, Polizeistation, Geschäfts- und Backsteinhäuser, Hochhäuser. Über die Dachkante geht es wieder hinunter. Auf Spitzdächern landet man nicht, man rutscht daneben auf die Strasse |
| Aufgaben | **Frei fahren** · **Sterne sammeln**: ein Stern auf einer Lichtsäule, oben zeigt ein Pfeil die Richtung; der nächste Stern erscheint mindestens rund 220 m entfernt · **Einparken**: ein Parkfeld leuchtet mit derselben hohen Lichtsäule, meist auf einem anderen der 5 Parkplätze; gerade hineinfahren (vorwärts oder rückwärts) und kurz stehen bleiben |
| Verkehr | aus, wenig (10 Autos) oder mehr (22 Autos), höchstens 30 km/h; die Autos warten an Kreuzungen und halten hinter den Spielern an |
| Hilfe | Unten links leuchten die gedrückten Tasten (bzw. Gamepad-Knöpfe) auf, `H` blendet die Hilfe aus. Rechts oben zeigt die Stadtkarte Ziel, Spieler und Verkehr |
| Pause | `Esc` / Start: Weiter, **Auto zum Start**, Neustart, Hauptmenü |

![Übungsstadt von oben](docs/stadt-uebersicht-2026-10.jpg)

| Supermarkt | Altstadt | Industrie |
|---|---|---|
| ![Supermarkt](docs/stadt-supermarkt.jpg) | ![Altstadt](docs/stadt-altstadt.jpg) | ![Industrie](docs/stadt-industrie.jpg) |
| **Skaterpark** | **Hafen** | **Wohnwagen** |
| ![Skaterpark](docs/stadt-skaterpark.jpg) | ![Hafen](docs/stadt-hafen.jpg) | ![Roki mit Wohnwagen am Flughafen](docs/stadt-wohnwagen.jpg) |
| **Kirche und Friedhof** | **S-Bahn** | **Boote vor der Küstenstrasse** |
| ![Kirche und Friedhof](docs/stadt-friedhof.jpg) | ![S-Bahn](docs/stadt-bahn.jpg) | ![Boote vor der Küstenstrasse](docs/boote.jpg) |

## Netzwerkspiel

1. Den Server starten: Docker, `npm start` oder einfach die [Windows-App](#windows-app) öffnen (sie ist gleich auch der Server).
2. Alle Mitspieler öffnen `http://<IP-des-Servers>:8090` und wählen **Netzwerkspiel**. In der [Android-App](#android-app) gibt man die Adresse dort ein. Die genaue Adresse zeigt die Seite **Netzwerkspiel** bzw. die Lobby an.
3. Pro Gerät meldet man 1 oder 2 Spieler an, als [Fahrer](#fahrer) oder als Gast mit Namen. Ein Fahrer fährt nur einmal mit: Wählen ihn zwei Geräte, behält ihn das erste, auf dem zweiten zählt das Rennen nicht für ihn. Bei 2 Spielern fahren beide im Splitscreen. Ein Fahrzeug wählt man hier noch nicht.
4. Wer zuerst in der Lobby ist, ist **Host**. Er stellt die Rennart ein (**Autorennen**, **Kart-Rennen mit Items** oder **Kart-Battle in der Stadt**), dazu Strecke, Runden und KI-Gegner.
5. In der Lobby wählt jeder sein Fahrzeug, und zwar immer aus der Klasse, die gerade eingestellt ist (Strasse, Offroad, Micro oder Kart). Wechselt der Host die Rennart, wechselt das Fahrzeug automatisch mit.
6. Die Gäste melden sich mit **Bereit ✔**. Der Host sieht „Rennen starten (2/3 bereit)“ und startet, wenn alle da sind. Ist er noch allein oder sind nicht alle bereit, fragt der Knopf einmal nach.
7. Wer während eines Rennens dazukommt, wartet in der Lobby aufs nächste Rennen. Der Host bekommt im Rennen eine Meldung („Cleo wartet in der Lobby“).
8. Der Host kann ein laufendes Rennen jederzeit für alle abbrechen: im Pause-Menü (`Esc`) oder in der Lobby mit **Rennen für alle abbrechen**, dann ein zweiter Klick zur Bestätigung.

![Lobby](docs/lobby.jpg)

So funktioniert es technisch:
- Jeder Client simuliert seine eigenen Autos und sendet deren Zustand 30-mal pro Sekunde.
- Der Server simuliert die KI-Gegner, entscheidet über Runden, Platzierungen und Zieleinlauf und verteilt den Spielstand an alle.
- Fremde Autos werden mit etwa 110 ms Verzögerung interpoliert, damit sie flüssig fahren.
- Kart-Rennen: Der Server führt die Items aller Karts – Boxen, Würfeln, Projektile, Minen und Treffer – und die KI-Karts samt ihrer Item-Taktik. Die Clients schicken nur „Item benutzen“ und den Drift- und Boost-Zustand ihrer Karts mit; Treffer, Schild und Turbo kommen vom Server zurück. Beim Battle führt der Server zusätzlich die Ballons und erkennt, wer ins Hafenbecken gefallen ist. Eigene Schüsse, Minen, Schild und Turbo erscheinen sofort beim Drücken; der Server bestätigt sie, und sein Schuss übernimmt den angezeigten.

## Fahrer

Unter **Fahrer** im Hauptmenü legt man Profile an, für jedes Familienmitglied eines (höchstens 50). Vor dem Rennen wählt man auf jedem Platz einen Fahrer oder **Gast**. Gäste fahren mit freiem Namen und sammeln nichts.

| Im Fahrtenbuch | Zählt |
|---|---|
| Rennen, Kart-Rennen | beendete Rennen, allein, im Splitscreen und im Netzwerk. Abgebrochene Rennen und das Kart-Battle zählen nicht |
| Podestplätze | Plätze 1 bis 3, wenn mindestens ein Auto dahinter liegt |
| Strecken, schnellste Runden | jede beendete Strecke, Auto und Kart mit eigener Bestzeit |
| Sterne, Parkfelder | aus beendeten Fahrten in der Übungsstadt, auch im Duell |

- Der Server speichert die Fahrer in `data/profiles.json`, jedes Gerät hat dazu eine Kopie im Browser. Beim Abgleich gilt immer der höhere Stand und die schnellere Runde.
- Ein gelöschter Fahrer verschwindet auf allen Geräten. Geht dagegen nur der Datenordner des Servers verloren, bringen die Geräte ihre Fahrer zurück.
- Die API ist `GET`, `POST` und `DELETE /api/profiles`. Änderungen nimmt der Server nur von der eigenen Seite an.

## Rangliste

Jedes beendete Rennen eines menschlichen Fahrers landet in der permanenten Rangliste (Hauptmenü → **Rangliste**):

| Spalte | Inhalt |
|---|---|
| Fahrer, Auto | Name und gewähltes Auto |
| Beste Runde | schnellste Runde – Standardwertung, über alle Rundenzahlen vergleichbar |
| Rennzeit | Gesamtzeit mit Rundenzahl – Wertung je Rundenzahl wählbar |
| Modus, Datum | Einzel, Splitscreen oder Netzwerk; Tag des Rennens |

- Die Wertung gilt pro Strecke. Angezeigt werden die Top 50, gespeichert bis zu 2000 Rennen pro Strecke.
- Für die Übungsfahrt gibt es zwei eigene Listen, **Stadt: Sterne** und **Stadt: Einparken**. Gewertet wird die Gesamtzeit für 5, 10 oder 20 Ziele, dazu wird das schnellste einzelne Ziel angezeigt. Erlaubt sind nur Stadtautos.
- Kart-Rennen haben pro Strecke eigene Listen (`kart:<strecke>`), nur mit Karts; wegen der Boosts liegt die Untergrenze 35 % unter der Höchstgeschwindigkeit.
- Der Server speichert alles in `data/leaderboard.json`. Diese Datei ist **git-ignoriert**. Im Repo liegt nur die leere Vorlage `data/leaderboard.template.json`, mit der ein neuer Server startet.
- Mit Docker wird `./data` in den Container eingebunden. Die Rangliste übersteht Neustarts und Image-Updates und lässt sich einfach sichern.
- In der Windows-App liegt die Rangliste in `%APPDATA%\Spidi Race\leaderboard.json`.
- In der Android-App liegt sie auf dem Gerät (die 50 besten Einträge jeder Wertung).
- Zurücksetzen: `data/leaderboard.json` (bzw. die Datei der Windows-App) löschen und den Server neu starten.
- Die API ist `GET /api/leaderboard?track=<id>` (ohne `track`: die Top 50 jeder Wertung) und `POST /api/leaderboard` mit `{ entries: [...] }`.
- Unplausible Zeiten werden abgewiesen: Keine Runde darf schneller sein, als das gewählte Auto die Strecke mit Höchstgeschwindigkeit durchfahren könnte, und das Auto muss zur Streckenklasse passen. Netzwerkrennen trägt nur der Server selbst ein, per HTTP gehen nur Einzel- und Splitscreen-Zeiten. Pro IP sind 10 Einträge pro Minute erlaubt. Einzel- und Splitscreen-Zeiten werden im Browser gemessen und lassen sich deshalb nicht völlig fälschungssicher prüfen.

## Entwicklung

Voraussetzung: **Node.js ≥ 22**, empfohlen ist **24 LTS** wie im Docker-Image und in der CI (`.nvmrc` liegt bei, also reicht `nvm use`)

```bash
npm install
npm run dev          # Vite-Client auf :5173 (Hot-Reload) + Spielserver auf :8090
npm test             # Strecken-, Physik-, KI-Rennsimulation, Stadt, Server und Rangliste (Vitest)
npm run typecheck    # TypeScript für shared, client und server
npm run build        # Produktionsbuild: client/dist + server/dist/index.cjs
npm start            # Produktionsserver auf :8090 (liefert auch den Client aus)
npm run assets       # CC0-Assets neu herunterladen (siehe unten)
```

**Windows-App** (`desktop/`, eigenes `package.json`, damit Docker und CI kein Electron laden):

```bash
npm run build -w client   # die App liefert client/dist aus
cd desktop
npm install
npm start                 # App lokal starten (auch unter Linux und macOS)
npm run typecheck
npm run dist              # Installer bauen – nur unter Windows (unter Linux bräuchte es Wine)
```

Den Installer baut im Normalfall GitHub Actions (siehe [Versionierung](#versionierung)).

**Android-App** (`android/`, braucht JDK 17 oder neuer und das Android SDK):

```bash
npm run build             # die App enthält client/dist
cd android
./gradlew assembleDebug   # app/build/outputs/apk/debug/app-debug.apk
node ../scripts/android-smoke.mjs   # Test auf einem laufenden Emulator
```

Die Testversion lässt sich neben der richtigen App installieren. Signierte APKs für Releases baut GitHub Actions. Den Schlüssel dafür legt `scripts/android-key.sh` einmal an.

**Neue Strecke anlegen:**
1. In `shared/src/tracks.ts` eine Liste von Kontrollpunkten `[x, z, höhe, breite?]` hinzufügen. Dazu ein Theme wählen (`alpine`, `coast`, `city`, `speedway`, `desert`, `forest`, `table`, `airport`, `snow`). Mit `modes: ['race']` bzw. `modes: ['kart']` erscheint eine Strecke nur im Autorennen bzw. nur im Kart-Rennen (ohne Angabe: alle im Autorennen, alle ausser Micro im Kart-Rennen). Optional kommen dazu: Galerien/Unterführungen, eine Kurvenüberhöhung (`banking`) für Micro `class: 'micro'` (mit `camera: 'topdown'`) und für Offroad `class: 'offroad'`, Untergründe (`surface`, `surfaces`) sowie Sprünge (`jumps`).
   Eine Strecke von A nach B entsteht aus einer Skipiste (`piste`, Format in `shared/src/ski/schema.ts`), die von unten nach oben gefahren wird. Dazu kommen wahlweise `sections` (Namen der Abschnitte). Beispiel: `shared/src/lauberhorn.ts`.
2. `npm test` ausführen. Der Test prüft, dass sich die Strecke nicht selbst schneidet und dass KI-Fahrer sie komplett befahren können.
3. Mit `http://localhost:5173/?view=<strecken-id>@<meter>` fährt die Kamera langsam ab der gewünschten Stelle über die Strecke, das ist praktisch zum Begutachten der Szenerie.

## Grafik-Assets

Alle Modelle und Texturen stehen unter **CC0 (Public Domain)** und liegen in [`client/public/cc0/`](client/public/cc0/CREDITS.md).

| Quelle | Paket | Verwendung |
|---|---|---|
| [Kenney](https://kenney.nl/assets/car-kit) | Car Kit | Formel- und Zukunftsrenner (`race`, `race-future`) und Wrackteile. Alle anderen Autos, die Karts ([kart.ts](client/src/render/kart.ts)), die Züge ([trains.ts](client/src/render/trains.ts)), die Industrie ([halls.ts](client/src/render/halls.ts)), die Schiffe ([ships.ts](client/src/render/ships.ts)), der Friedhof ([churchyard.ts](client/src/render/churchyard.ts)) und der Skaterpark ([skatePark.ts](client/src/render/skatePark.ts)) sind eigene Modelle aus dem Code ([streetCars.ts](client/src/render/streetCars.ts), [bodywork.ts](client/src/render/bodywork.ts)) |
| [Kenney](https://kenney.nl/assets/fantasy-town-kit) | Fantasy Town Kit | Brunnen, Marktstände und Laternen der Altstadt |
| [Kenney](https://kenney.nl/assets/retro-urban-kit) | Retro Urban Kit | Parkbänke |
| [Kenney](https://kenney.nl/assets/food-kit) | Food Kit | Frühstückstisch: Müslischale, Tassen, Teller, Croissant, Besteck, Obst |
| [Kenney](https://kenney.nl/assets/blaster-kit) | Blaster Kit | Blaster auf den Karts, Schaumstoffpfeile, Granaten als Minen |
| [ambientCG](https://ambientcg.com) | Asphalt031, Grass004, Rock064, Snow010A, Ground080, Gravel043, Concrete034 | Strasse, Gelände, Bankett, Mauern |
| [ambientCG](https://ambientcg.com) | Ground106, Ground037, Ground071, Ground093C, Rock029, Ground097 | Offroad: Waldweg, Waldboden, Schlamm, Dünen, roter Fels, Wüstenpiste |
| [ambientCG](https://ambientcg.com) | Wood049 | Micro: Holztisch |

**Lauberhorn:** Die Linie der Strecke stammt aus OpenStreetMap (© [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright), ODbL 1.0), die Höhen von [swisstopo](https://www.swisstopo.admin.ch/de/hoehenmodell-swissalti3d) (swissALTI3D). Die Daten in `shared/src/lauberhornGeo.ts` stehen ebenfalls unter der ODbL.

`npm run assets` ([scripts/fetch-assets.mjs](scripts/fetch-assets.mjs)) lädt die Original-Pakete herunter und kopiert nur die benötigten Dateien nach `client/public/cc0/`. Dabei entsteht auch die Datei `CREDITS.md` neu.

Fehlen die Assets oder lassen sie sich nicht laden, startet das Spiel automatisch mit der prozeduralen Grafik aus Version 0.1.0.

## Architektur

```
shared/   Fahrphysik, Strecken (Catmull-Rom-Spline), Autos, Rennlogik, KI, Netzwerkprotokoll,
          Übungsstadt (town.ts), Stadtverkehr (traffic.ts), Aufgaben (townTasks.ts),
          Flughafen-Layout für beide Flughafenstrecken (airport.ts), Modus-Zuordnung (tracks.ts: RACE_TRACKS, KART_TRACKS)
client/   Vite + Three.js
  src/render/   Asset-Loader, Gelände (Splat-Shader), Strasse, Szenerie, Frühstückstisch/Küche, Automodelle, Kameras
  src/ui/       app.ts (Ablauf, Pause) · menus · town · results (Ergebnis, Rangliste) · lobby · widgets · prefs
                html.ts: Templates, die jede Einsetzung automatisch escapen
  src/game.ts   Spielschleife (feste 60 Hz), Splitscreen, Interpolation, Netz-Sync
  src/townGame.ts, townHud.ts, render/townWorld.ts   Übungsfahrt in der Stadt
  src/render/buildingKit.ts   Gebäude der Übungsstadt: Farbvarianten per Shader, Industriehallen, Supermarkt
  src/render/nature.ts     Bäume, Büsche, Felsen, Kakteen und Lagerplatz (Vorschau: nature-preview.html)
  src/render/ownBuildings.ts  Häuser, Läden und Hochhäuser aus den Grundrissen in shared/src/buildingPlans.ts
  src/androidApp.ts, localBoard.ts   Android-App: Serveradresse, Rangliste auf dem Gerät
  src/profiles.ts, ui/profiles.ts    Fahrer: Abgleich mit dem Server, Auswahl und Fahrtenbuch (Regeln in shared/src/profile.ts)
  src/render/airportScenery.ts   Flughafen-Kulisse (drei gekreuzte Pisten, Docks, Tower, Hangars, Fracht, Rollwegbrücke, geparkte und startende Flugzeuge)
  src/render/townAirport.ts      Flugplatz der Übungsstadt (Piste, Rollweg, Vorfeld, Terminal, Fracht, Tower, Flugzeuge)
  src/render/helicopter.ts       Rettungshelikopter (aus Spidi Flight), sein Flug steht in shared/src/townHelicopter.ts
  src/render/flight/             Verkehrsflugzeug und A400M (planeModel.ts) und ihre Bausteine, aus Spidi Flight
  src/render/lorry.ts            Sattelschlepper
  src/render/containers.ts       Container: auf dem Sattelschlepper und gestapelt
  src/render/ski/                Lauberhorn: die Welt der Piste aus Spidi Ski (pisteView.ts setzt sie zusammen), Geometrie in shared/src/ski/
server/   Node + ws: app.ts (HTTP, Statik, API, WebSocket-Upgrade), room.ts (Lobby, Rennstatus, KI), leaderboard.ts,
          profiles.ts
desktop/  Windows-App (Electron, eigenes package.json, kein Workspace): main.ts startet den Server im App-Prozess
          und öffnet das Spielfenster; preload.ts reicht nur die LAN-Adresse für die Lobby und das Update ans Spiel weiter
android/  Android-App (eigenes Gradle-Projekt ohne weitere Bibliotheken): WebView im Vollbild mit den Dateien aus client/dist
.github/  CI: Typecheck, Tests und Build bei jedem Push, dazu Typecheck und Bundle der Windows-App ·
          Windows-App: Installer, Docker-Image und APK bei jedem Versions-Tag · Android-App: Test auf einem Emulator · Dependabot (ohne Major-Updates von TypeScript, @types/node, Node)
scripts/  Asset-Download
```

- **Physik**: ein eigenes, deterministisches Arcade-Modell (Einspurmodell mit Grip-Limit). Derselbe Code läuft im Browser und auf dem Server. Der Fahrkern `driveCar` ist für Strecken und Stadt gleich, nur der Rand unterscheidet sich: Leitplanken entlang des Splines bzw. Gebäude, Bäume und Pylonen in der Stadt.
- **Strecken**: Die Strasse ist ein Spline mit einem Kontrollpunkt etwa alle 2 m. Strassenbelag, Bankette, Leitplanken und Gelände werden daraus erzeugt, die Szenerie wird mit festem Zufalls-Seed verteilt.
- **Rendering**: Bäume, Felsen und Häuser sind InstancedMeshes, so bleibt die Zahl der Draw Calls auch mit tausenden Objekten klein. Der Splitscreen nutzt einen einzigen Renderer mit bis zu vier Scissor-Viewports. Bei 3 und 4 Ansichten sinkt die Auflösung automatisch in Schritten (bis 60 %), solange die Bildrate unter etwa 45 Bildern pro Sekunde liegt.

## Versionierung

Das Projekt folgt [Semantic Versioning](https://semver.org/lang/de/). Änderungen stehen im [CHANGELOG](CHANGELOG.md), Releases sind als Git-Tags `vX.Y.Z` markiert. Die Version steht auch unten rechts im Hauptmenü.

Die Version steht in allen `package.json` (Root, `shared`, `client`, `server`, `desktop`). Jeder gepushte Tag `vX.Y.Z` startet den Workflow **Windows-App**: Er baut auf Windows den Installer und baut das Docker-Image und die signierte APK und legt das GitHub-Release mit dem passenden CHANGELOG-Abschnitt, `Spidi-Race-Setup-X.Y.Z.exe`, `Spidi-Race-X.Y.Z.apk` und `latest.yml` an (daraus lesen die Windows-Apps bis 2.12.0 die neueste Version).

## Lizenz und Credits

- **Code**: [MIT](LICENSE) – created by Adrian S. and Anthropic Claude
- **Modelle und Texturen**: CC0 von [Kenney](https://kenney.nl) und [ambientCG](https://ambientcg.com). Herzlichen Dank! Details stehen in [CREDITS.md](client/public/cc0/CREDITS.md).
- *Need for Speed* ist eine Marke von Electronic Arts. Spidi Race ist ein unabhängiges Fan-Projekt ohne Verbindung zu EA.
