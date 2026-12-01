# COUNTERVOID

2.5D-Weltraum-Shooter (Horizontal-Shmup): Spiellogik auf einer 2D-Ebene, alles andere echtes 3D —
prozedural erzeugte Modelle, Bloom, Parallax-Tiefe. Das Schiff steht rechts und feuert nach links,
die Leere drängt von links heran.

**Online spielen:** https://harry-smivvers.github.io/CounterVoid/ (wird bei jedem Push auf `main` per GitHub Actions neu gebaut)

![Startmenü mit 3D-Logo und Attract-Modus](docs/menu.png)
![Boss HIVE CARRIER in Sektor 2](docs/boss.png)

## Starten
```bash
npm install
npm run dev        # Entwicklungsserver (http://localhost:5173)
npm run build      # statischer Build nach dist/ (beliebiger Static-Host, relative Pfade)
npm run preview    # Build lokal ansehen
```

## Steuerung
| | Desktop | Gamepad | iPhone (quer) |
|---|---|---|---|
| Bewegen | WASD / Pfeiltasten | Stick / D-Pad | linker Daumen (relativer Stick) |
| Feuern | Leertaste (J/Z) | A / RT | rechter Daumen halten |
| Fokus (langsam + Hitbox) | Shift | LT | — (analoger Stick) |
| Bombe | B / X | B / X / LB | BOMB-Button |
| Pause | P / Esc | Start | ⏸ oben rechts |
| Ton | M | — | im Pause-Menü |
| Vollbild | F | — | automatisch beim Start (Android) / PWA (iOS) |

## Spiel
- Wellen mit Formationen (Sinus-Schlange, V, Zange, Zickzack, Sturzflug, Looping, Minenwand), Asteroiden
  (teils mit Erz), Minen, Spinner, Gunships mit Eskorte, Lancer mit telegraphiertem Laser; ab Welle 8 Elite-Gegner mit Panzerplatten.
- Sektor = 6 Wellen: Welle 3 Mini-Boss **WARDEN**, Welle 6 Boss – abwechselnd **VOID TITAN** (Laser-Sweep)
  und **HIVE CARRIER** (Dart-Schwärme, Ringsalven mit Lücke). Danach Warp-Sprung in den nächsten Sektor mit eigener Farbstimmung.
- Power-ups (Form + Farbe): Kristall/Gold = Waffenstufe (bis MAX mit Durchschlag, ab 3 Option-Drohnen),
  Kugel/Grün = Schild, Herz/Pink = 1UP, Stachelkugel/Violett = Bombe.
- Score: Kombo bis x8, Graze-Bonus, Score-Kristalle (füllen die **Overdrive**-Leiste → 6 s goldenes Dauerfeuer),
  Bullet-Cancel beim Abschuss schwerer Gegner, Wellen- und No-Damage-Bonus.
- Schwierigkeit EASY/NORMAL/HARD, CONTINUE ab der aktuellen Welle (Score-Reset), Top-5 mit Arcade-Initialen.
- Touch: Auto-Fire standardmäßig an (Pause-Menü), relativer Stick, Bombe mit Zähler. Einstellungen: Screenshake, Grafik, Auto-Fire.

## Projektstruktur
```
src/main.ts     Bootstrap, Loop, Test-Hook window.__cv
src/game.ts     Zustände, Entities, Wellen, Boss, Kollisionen, Juice, Kamera
src/models.ts   prozedurale 3D-Modelle + geteilte Materialien
src/fx.ts       Partikel, Schockwellen, Sterne, Nebel, Planet, Bullet-Pools (instanced)
src/trail.ts    Ribbon-Trails
src/logo.ts     extrudiertes 3D-Logo
src/audio.ts    Web-Audio-SFX + Synthwave-Sequencer
src/input.ts    Tastatur, Gamepad, Multitouch
src/ui.ts       HUD & Menüs (DOM)
tools/          Playwright-Tests (test, touch, boss, lancer, soak, …)
```

## Tests
Dev-Server laufen lassen (`npm run dev`), dann:
```bash
./tools/all.sh          # komplette Regressions-Suite (Playwright, ~6 min)
node tools/test.cjs     # Desktop + iPhone 15 quer: Screenshots, Konsole, FPS
node tools/perf.cjs     # Draw Calls / Dreiecke / CPU-Zeit
```
Debug-URL-Parameter: `?autoplay&god&wave=6&pwr=4&q=0|1|2&noaa`.

## Performance
Geteilte Geometrien/Materialien, Object-Pools, instanzierte Geschosse/Partikel/Kristalle, Shader-Vorkompilierung,
Bloom in ¼-Auflösung auf Touch, dynamische Auflösung (1,0–2,0) auf Touch, adaptive Qualität (MSAA → Pixel-Ratio → Bloom).
Gemessen: ≤ ~95 Draw Calls inkl. Post-Processing, ~20k Dreiecke, 0,2–0,6 ms CPU pro Frame.

Siehe auch `RESEARCH.md`, `STYLEGUIDE.md`, `IMPROVEMENTS.md`.

## Lizenzen
Keine externen Grafik-/Audio-Assets. Schriften: Orbitron (SIL OFL, via @fontsource),
Droid Sans Bold (Apache 2.0, als 3D-Logo-Font, auf benötigte Glyphen reduziert).

## Bekannte Einschränkungen
- Die 60-fps-Abschätzung fürs iPhone basiert auf Messungen von CPU-Zeit, Draw Calls und Dreiecken sowie auf der
  dynamischen Auflösung – auf echter iPhone-Hardware wurde in dieser Umgebung nicht gemessen.
- Headless-Chromium rendert per Software: FPS-Werte aus `tools/test.cjs` sind dort nicht repräsentativ.
- iOS Safari unterstützt weder `navigator.vibrate` noch die Fullscreen-API für Seiten: Vollbild auf dem iPhone
  über „Zum Home-Bildschirm“ (PWA). Haptik gibt es auf Android und mit Gamepads.
- Ton startet erst nach der ersten Eingabe (Browser-Autoplay-Regeln).
