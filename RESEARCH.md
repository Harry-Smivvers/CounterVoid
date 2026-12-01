# COUNTERVOID – Genre-Recherche (Horizontal-Shooter / 2.5D-Shmup)

Stand: Phase 1. Quellen: eigene Genre-Kenntnis + Web-Recherche (siehe unten).

## Analysierte Referenzen

| Spiel | Was es stark macht | Übernahme für COUNTERVOID |
|---|---|---|
| **Ikaruga** (Treasure) | Ein einziges, glasklares Kernsystem (Polarität schwarz/weiß), auf dem jedes Gegner- und Leveldesign aufbaut. Chain-System belohnt Lernen; „langsame“ Level werden durch Meisterschaft schnell. 3D-Modelle auf 2D-Ebene, Kamera schwenkt für Dramatik. | Wenige, klar lesbare Farbcodes (Spieler = Cyan, Feinde = Magenta, Feindgeschosse = heißes Orange-Pink). Kombo-Multiplikator, der schnelles Abschießen belohnt. |
| **Sine Mora EX** | Opulente 3D-Szenerie bei strikt 2D-Spielfläche, starke Bossinszenierung mit Mehrphasen-Bossen, Treffer kosten Zeit/Kombo. | Bosse mit Phasen, HP-Leiste, Warnung vor Auftritt; Treffer resetten den Multiplikator. |
| **R-Type Final 2** | Ikonisches, detailliertes Schiffsdesign; „Force“-Modul; Gegnerformationen, die Raum strukturieren; große mechanische Bosse aus vielen Teilen. | Prozedurale Schiffe aus mehreren Teilen (Rumpf, Cockpit, Leuchtstreifen, Triebwerk). Boss aus mehreren rotierenden Bauteilen mit verwundbarem Kern. |
| **Gradius V** | Power-up-Leiste & Options, kameraführende Inszenierung in 3D, Gegner kommen in Formationen (Wellen, die als Ganzes zerstört Bonus geben). | Waffenstufen (1–5) mit sichtbarem Unterschied; Formationswellen (Sinus, V, Linie, Zange). |
| **Söldner-X 2** | Viel Partikel/Bloom, Waffenwechsel, Kettenbonus, sehr „glänzende“ Optik. | Bloom/Glow auf allem Leuchtenden, Funkenregen bei Treffern. |
| **Jamestown** | Hervorragende Lesbarkeit: Geschosse heben sich klar vom Hintergrund ab; kleiner Hitbox-Kern; „Vaunt“-Risiko/Belohnung. | Kleiner, sichtbarer Hitbox-Punkt beim Spieler; Feindgeschosse immer über allem und mit hellem Kern. |
| **Steredenn** | Roguelike-Wellen, Mischung aus Umweltgefahren (Asteroiden) und Gegnermustern, kurze Runs. | Prozedurale Wellen mit steigender Intensität, Asteroiden als Umweltgefahr, die zerbrechen. |
| **Nex Machina** (Housemarque) | „Wenn du einen Gegner triffst, muss es sich gut anfühlen“ – massive Partikel-/Voxel-Explosionen, Schockwellen, Debris mit Physik; Zerstörung ist Kernloop. | Explosion = Blitz + Schockwellen-Ring + Funken + Trümmer (lit) + Screenshake + Sound-Schichtung. |

## Querschnitt: Was gute Shmups ausmacht

### Game Feel / Juice
- **Sofortiges Feedback** auf jede Eingabe (Schuss-Sound, Mündungsblitz, leichter Rückstoß).
- **Treffer-Feedback**: weißer Hit-Flash am Gegner (1–2 Frames), Funken in Schussrichtung, kurzer Ton.
- **Hit-Stop**: wenige Frames Freeze bei großen Abschüssen / Spielertreffer, verstärkt Wucht.
- **Screenshake** trauma-basiert (quadratischer Abfall), nie dauerhaft – sonst leidet Lesbarkeit.
- **Explosionen geschichtet**: Flash → Schockwelle → Funken → Rauch/Trümmer → Nachglühen.
- **Banking**: Schiffe rollen in Bewegungsrichtung, zeigen so ihre 3D-Form.

### Lesbarkeit
- Feindgeschosse: eigene, gesättigte Farbe, heller Kern, über allen Ebenen gerendert.
- Hintergrund dunkel & entsättigt, Vordergrund-Objekte hell & gesättigt.
- Kleine Spieler-Hitbox, sichtbar gemacht.
- Telegraphing: Bosse/Gegner kündigen Angriffe an (Aufleuchten, Warnung).

### Gegner & Muster
- Formationen statt Einzelgegner: Sinus-Schlange, V-Formation, Zange von oben/unten, Linie.
- Gegnertypen mit klarer Rolle: Futter (Darts), Schützen (Spinner), Tanks (Gunships), Hindernisse (Asteroiden, Minen).
- Muster: gezielt (aimed), Fächer (spread), Ring/Spirale, Laser-Sweep beim Boss.

### Bosse
- Auftritt mit Warnung (Sirene, Banner), große HP-Leiste.
- Mehrere Phasen mit wechselnden Mustern, zunehmend aggressiver.
- Verwundbarer Kern, rotierende Bauteile, epischer Tod (Kettenexplosionen, langer Hit-Stop).

### Power-ups
- Klar unterscheidbar durch Form + Farbe, drehen sich, pulsieren.
- Waffenstufen mit sichtbarem Fortschritt; Schild; Extraleben selten; Bombe als Notfall.

### Sound
- Geschichtete SFX (Transient + Körper), Musik mit Drive (Synthwave-Bass/Kick), Ducking bei Bossen.

### Mobile
- Touch-Controls halbtransparent, relativer Stick (Ursprung = Daumenposition), großer Feuer-Button.

## Qualitäts-Checkliste (wird in jeder Verbesserungsrunde geprüft)

Status nach Runde 22: alle Punkte umgesetzt (Details und Messwerte in IMPROVEMENTS.md). Einschränkung: „60 fps iPhone“ ist per Messung von CPU-Zeit (0,2–0,6 ms), Draw Calls (≤ ~95) und Dreiecken (~20k) plus adaptiver Qualität abgesichert, aber mangels echtem Gerät nicht auf Hardware gemessen.

**Optik**
- [x] Alle Objekte echte 3D-Modelle, Banking/Rotation sichtbar
- [x] Bloom/Glow auf Emissiven, dunkler Hintergrund mit Parallax-Sternen/Nebel
- [x] Explosionen geschichtet (Flash, Ring, Funken, Trümmer)
- [x] Hit-Flash an Gegnern
- [x] Konsistente Farbcodes laut STYLEGUIDE
- [x] 3D-Logo animiert im Menü

**Spielgefühl**
- [x] Steuerung reaktionsschnell, leichte Beschleunigung, kein Rutschen
- [x] Screenshake + Hit-Stop dosiert
- [x] Formationswellen + steigende Schwierigkeit
- [x] Boss mit Phasen + Warnung
- [x] Power-ups / Waffenstufen spürbar
- [x] Kombo-Multiplikator
- [x] Sound-Effekte + Musik

**Qualität**
- [x] Keine Konsolenfehler
- [x] 60 fps Desktop, Ziel 60 fps iPhone (Pooling, geteilte Geometrien, adaptive Qualität)
- [x] Touch: Stick + Feuer, Multitouch, Safe Areas, kein Zoom/Scroll
- [x] Pause, Game Over, Neustart, Highscore
- [x] PWA-Manifest, Icon, Querformat

## Quellen
- Ikaruga's rule of threes – https://pcgamer.com/ikarugas-rule-of-threes
- Ikaruga (Wikipedia) – https://wikipedia.com/wiki/Ikaruga
- The Anatomy of a Shmup – https://gamedeveloper.com/design/the-anatomy-of-a-shmup
- Game Feel survey (Pichlmair & Johansen) – https://arxiv.org/pdf/2011.09201
- Sine Mora review – https://www.gamesradar.com/au/sine-mora-review
- Nex Machina voxels – https://www.pcgamer.com/why-i-love-being-overwhelmed-by-the-voxel-powered-explosions-of-nex-machina
- Nex Machina interview – https://gamesradar.com/housemarque-nex-machina-ps4-interview
- Designing the bullet-hell-scape of Nex Machina – https://gamedeveloper.com/design/how-housemarque-designed-the-vibrant-bullet-hell-scape-of-i-nex-machina-i-
- Steredenn review – https://www.pocketgamer.com/steredenn/steredenn-review-a-thrilling-hybrid-of-bullet-hell-and-roguelike/
- Designing smart, meaningful shmups – https://gamedeveloper.com/design/designing-smart-meaningful-shmups
