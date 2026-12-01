# COUNTERVOID – Styleguide

## Leitidee
„Gegen die Leere.“ Ein einsames, leuchtendes Schiff kämpft gegen eine Flut aus der Dunkelheit.
Dunkler, kalter Weltraum – eine einzige, starke Akzentfarbe gehört dem Spieler.

## Farben
| Token | Hex | Verwendung |
|---|---|---|
| `void-black` | `#05060B` | Hintergrund, Basis |
| `void-deep` | `#0B1024` | Nebel, Panels |
| `accent` (Counter Cyan) | `#2BF5FF` | Spieler, Spielerschüsse, Logo-Front, UI-Akzent |
| `accent-dim` | `#0E7C8C` | Sekundäre UI, Rahmen |
| `hostile` (Void Magenta) | `#FF2E88` | Gegner-Leuchtteile |
| `hostile-shot` | `#FF6A3D` + weißer Kern | Feindgeschosse (immer heller Kern, höchste Ebene) |
| `gold` | `#FFC93C` | Waffen-Power-up, Score-Highlights |
| `shield` | `#6CFFB0` | Schild |
| `text` | `#E8F7FF` | Fließtext |
| `text-muted` | `#7A8BA8` | Hinweise |

Regel: Cyan = Freund, Magenta/Orange = Gefahr, Gold = Belohnung. Niemals vermischen.

## Typografie
- **Display / HUD**: Orbitron (SIL OFL, gebündelt via @fontsource), 700–800, Großbuchstaben, Laufweite +0.15em.
- **3D-Logo**: Droid Sans Bold (Apache 2.0) als Extrusion, Front Cyan-emissiv, Flanken dunkles Metall.
- **Fließtext**: System-UI-Stack, 400–600.

## Logo
„COUNTERVOID“ in einem Wort, Großbuchstaben. Im Spiel als extrudiertes 3D-Logo mit Glow
(Bloom) und langsamer Pendel-Rotation. Icon: stilisiertes Schiff (Pfeil nach links) im Cyan-Ring
auf `void-black`.

## Materialien (3D)
- Rümpfe: dunkles Metall (`MeshStandardMaterial`, metalness 0.6–0.8, roughness 0.35), flatShading.
- Leuchtteile: emissiv, Bloom erledigt den Glow.
- Projektile/Partikel: `MeshBasicMaterial`, additive Blending.

## UI
- Halbtransparente Panels (`rgba(11,16,36,0.55)`), 1px Rahmen in `accent-dim`, leichter Glow.
- Touch-Controls: 25–35 % Deckkraft, beim Drücken 55 %.
- Bewegung: UI-Übergänge 150–250 ms, ease-out.

## Sound
Synthwave: Sägezahn-Bass, Square-Leads, Noise-Hats; SFX synthetisch (Web Audio), keine Samples.

## Ergänzungen aus der Verbesserungsschleife (Stand Runde 30)

### Gefahren-Sprache (Feinde)
| Element | Look | Bedeutung |
|---|---|---|
| Nadel | längliche pinke Kapsel, in Flugrichtung ausgerichtet | schneller, **gezielter** Schuss – ausweichen durch Seitwärtsbewegung |
| Orb | orange Kugel mit weißem Kern, pulsiert | langsames **Flächen**-Muster (Ring, Spirale, Fächer) – Lücken suchen |
| Warnlinie | dünne, pulsierende Magenta-Linie | Laser folgt in ≤ 1,2 s – Bahn verlassen |
| Chevron am linken Rand | blinkendes Magenta-Dreieck | schwerer Gegner fliegt gleich ein |
| Magenta-Aufglühen am Rumpf | Lade-Telegraph | dieser Gegner feuert gleich |
| Teal-Metallplatten | Elite-Panzerung | erst Platten abschießen (Cyan-Funken = Panzerung getroffen) |
| Rauch + Funken | Schadenszustand | Gegner unter 50 % HP |

### Belohnungs-Sprache (Gold)
Gold gehört ausschließlich Belohnungen: Score-Kristalle, Waffen-Power-up, Kombo-Leiste/-Callouts,
Overdrive (Leiste, goldene Schüsse und Flügelspuren), Erz-Asteroiden, Score-Popups ab 400 Punkten.

### Power-up-Silhouetten
Waffe = Kristall (Gold) · Schild = Kugel (Grün) · 1UP = Herz (Pink) · Bombe = Stachelkugel (Violett).
Form und Farbe sind redundant (farbenblind-tauglich).

### Sektor-Paletten (Nebel-Tint A / B, Key-Light übernimmt 25 % von A)
| Sektor | Name | A | B |
|---|---|---|---|
| 1 | OUTER RIM | `#2BF5FF` | `#FF2E88` |
| 2 | EMBER REACH | `#FF9A3C` | `#7A3CFF` |
| 3 | VERDANT WASTE | `#3CFF9A` | `#FF3C5A` |
| 4 | THE DEEP VOID | `#6A8CFF` | `#FF2EFF` |
Der Boss-Kern übernimmt Farbe B des Sektors.

### Post-Effekte (dosiert)
Bloom (Schwelle 0,85) · chromatische Aberration nur als kurzer Puls bei Treffer/Bombe/Bosstod ·
Belichtungsblitz bei Treffern · Letterbox nur beim Boss-Intro. Screenshake-Schalter deaktiviert auch die Aberration.
