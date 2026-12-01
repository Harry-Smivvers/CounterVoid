# COUNTERVOID – Verbesserungsprotokoll

**Kurzüberblick:** Grundspiel (14:53–15:05), danach 34 Verbesserungsrunden bis 17:00. Schwerpunkte:
Game Feel (Hit-Stop, Shake, Aberration, Explosionslicht, Kristalle, Overdrive), Lesbarkeit (Telegraphing, Warnlinien,
Nadel/Orb, Rand-Chevrons, Silhouetten), Inhalt (6 Gegnertypen + Elite, Warden, 2 Bosse, 4 Sektoren, 8 Formationen),
Mobile (Touch-Fixes, Auto-Fire, dynamische Auflösung, Safe Areas), Qualität (12+ Playwright-Tests, Soak, Perf-Audit).
Gefundene und behobene Bugs sind in den Runden fett als **Bugfix** markiert.

Test-Setup jeder Runde: `node tools/test.cjs` (Playwright, Desktop 1280×720 + iPhone 15 quer),
Screenshots in `shots/`, Konsole geprüft, FPS über `window.__cv.fps`.
Hinweis: Headless-Chromium rendert per Software (SwiftShader) → absolute FPS dort nicht repräsentativ
(~10 fps mit Bloom, 25–57 fps ohne). Die adaptive Qualitätsstufe greift in diesem Fall automatisch.

## Runde 0 – Grundspiel (14:53–15:05)
- Komplettes Grundspiel: Menü mit 3D-Logo, 5 Gegnertypen + Boss, Waffenstufen, Schild, Bomben, Kombo, Highscore, Pause, Game Over, Touch-Steuerung, PWA.
- Fix: weißer Punkt in Bildmitte (InstancedMesh der Geschosskerne startete mit 500 Identitäts-Instanzen).
- Fix: Bloom im Menü überstrahlte das Logo → Stärke 0.7 / Radius 0.35 / Schwelle 0.85, Logo-Emission reduziert.

## Runde 1 (15:05–15:15)
| Was | Warum | Ergebnis |
|---|---|---|
| Wellen-Pacing: Gruppen überlappen (Faktor 0.72 → 0.45 mit steigender Welle), Gunships kommen mit Dart-Eskorte, Wellen-Clear-Bonus (250 × Welle) | Debug-Lauf zeigte bis zu 10 s Leerlauf in Welle 3 (Checkliste: „Formationswellen + steigende Schwierigkeit“) | Bildschirm bleibt durchgehend belebt, Wellen enden mit Belohnung |
| Spielerschüsse als schlanke Laser-Bolzen (Kapsel r=0.05, L=1.5), weniger Overbright; weißer Impact-Flash bei jedem Treffer | Mit Bloom wirkten die Schüsse wie klobige „=“-Blobs (Lesbarkeit, Treffer-Feedback) | Klarere, „schnellere“ Schüsse; Treffer sind sichtbar |
| 3D-Logo-Font auf 10 benötigte Glyphen reduziert (`tools/subset-font.cjs`) | Bundle war 922 kB, davon ~400 kB Font-JSON (mobile Ladezeit) | JS-Bundle deutlich kleiner (siehe Build-Ausgabe) |
| _Nachtrag_ | Bundle 922 kB → 604 kB (gzip 264 → 161 kB) | |

## Runde 2 (15:08–15:20)
| Was | Warum | Ergebnis |
|---|---|---|
| **Bugfix Touch-Start**: Das Menü-Overlay fing Taps ab und ignorierte Touch-Pointer → „TAP TO START“ ging auf dem iPhone nicht. Ganzes Menü ist jetzt Startfläche. Neuer Test `tools/touch.cjs` (CDP-Multitouch: Stick + Feuer gleichzeitig) | Neuer Multitouch-Test schlug fehl (state blieb `menu`) | Test grün: Start per Tap, Schiff bewegt sich per Stick während Feuer gehalten wird, kein Scroll/Zoom |
| Gegner-Lesbarkeit: hellere Rümpfe + leichte Eigenemission (Magenta-Stich), Hit-Flash addiert auf Basis-Emission | Darts verschwanden fast im dunklen Hintergrund (Checkliste Lesbarkeit) | Gegner heben sich klar ab, Flash funktioniert weiter |
| Hintergrund-Tiefe: Gasplanet mit Bändern, Fresnel-Atmosphäre und Ring (Shader, 3 Draw Calls) + 28 instanzierte Trümmer hinter der Spielebene mit tiefenabhängiger Parallaxe | Szene wirkte flach; 2.5D-Referenzen (Sine Mora, R-Type Final) leben von Tiefenebenen | Deutlich mehr räumliche Tiefe; Planet abgedunkelt, damit er nicht mit Gegnern konkurriert |

## Runde 3 (15:10–15:22)
| Was | Warum | Ergebnis |
|---|---|---|
| Angriffs-Telegraphing: Spinner & Gunships glühen 0,45 s vor jedem Schuss magenta auf, Ladepartikel ziehen sich zusammen | Checkliste „Telegraphing“ – faire, lesbare Angriffe | Angriffe sind vorhersehbar, ohne leichter zu werden |
| Graze-System: Beinahe-Treffer (< 1,6 u) geben 25 × Multiplikator Punkte, Cyan-Funken, leiser Ton; Zähler im Game-Over | Risiko/Belohnung (Jamestown/Ikaruga-Chains) – belohnt präzises Ausweichen | Mehr Tiefe im Scoring |
| Performance: CPU-Messung pro Frame (`__cv.updateMs`), Per-Frame-Allokation entfernt, Bloom auf Touch-Geräten mit ¼-Auflösung, adaptive Qualität kann einmalig wieder hochschalten | Ziel 60 fps iPhone | Spiellogik **0,17 ms/Frame**, 42 Draw Calls, ~13k Dreiecke im Bosskampf → nur Füllrate/Bloom relevant |
| Feindgeschosse sattes Orange mit kleinerem weißen Kern; Boss mit eigenem dunklen Rumpfmaterial; Boss-Treffer +10 Punkte | Ohne Bloom wirkten Geschosse weiß-blass, Boss pastellig | Bessere Lesbarkeit, Boss wirkt bedrohlicher |

## Runde 4 (15:14–15:30)
| Was | Warum | Ergebnis |
|---|---|---|
| Option-Drohnen (Gradius-Stil): ab PWR 3 eine, ab PWR 4 zwei 3D-Drohnen, die der Flugbahn des Schiffs folgen und mitfeuern | Power-up-Fortschritt soll sichtbar & spürbar sein (Checkliste Power-ups) | Waffenstufen fühlen sich deutlich unterschiedlich an |
| Boss-Intro-Inszenierung: Letterbox-Balken + Kamera-Push-in auf die Boss-Position (3,2 s), Boss fliegt schneller ein | Bosse brauchen einen Auftritt (Sine Mora, R-Type) | Dramatischer Bosseinstieg, danach normale Kamera |
| Gamepad (Standard-Mapping: Stick/D-Pad, A/RT feuern, B/X/LB Bombe, Start Pause) + Pfeiltasten/Enter-Navigation in Pause- & Game-Over-Menü; Auto-Repeat löst keine Menüaktion mehr aus | Qualität/Komfort; vorher konnte gehaltene Leertaste nach dem Tod sofort „Restart“ auslösen | Menüs komplett ohne Maus bedienbar |
| Regression behoben: PWR 4 + Drohnen + Bloom flutete den Bildschirm → weniger, stärkere Schüsse, Schussfarbe weniger Overbright, Drohnen feuern jeden 2. Tick | Lesbarkeit (Feindgeschosse dürfen nie untergehen) | Bildschirm bleibt lesbar bei voller Feuerkraft |

## Runde 5 (15:17–15:35)
| Was | Warum | Ergebnis |
|---|---|---|
| Neuer Gegner **Lancer** (ab Welle 3): rollt beim Laden immer schneller, 1,1 s pulsierende Warnlinie über die ganze Bahn, dann 0,6 s Laserstrahl mit Screenshake, Funken & eigenem Sound | Gegnervielfalt + Raumkontrolle über Gefahrenzonen statt nur Geschosse (R-Type/Ikaruga) | Getestet (`tools/lancer.cjs`): Warnlinie → Strahl → Treffer funktioniert, Strahl bleibt flach auf der Spielebene |
| Schwebende Score-Popups am Abschussort (gepoolte DOM-Knoten, CSS-Animation, große Gold-Zahlen ab 400 Punkten) | Checkliste Treffer-Feedback: Belohnung sichtbar dort, wo man hinschaut | Abschüsse fühlen sich wertiger an, Multiplikator wird direkt erfahrbar |
| Sektor-Themes: alle 6 Wellen neuer Sektor (OUTER RIM → EMBER REACH → VERDANT WASTE → THE DEEP VOID) mit Banner und weich überblendeter Nebel-Farbstimmung | Progressionsgefühl über lange Runs | Jeder Sektor sieht anders aus, ohne neue Assets |

## Runde 6 (15:19–15:40)
| Was | Warum | Ergebnis |
|---|---|---|
| Boss-Klimax: in Phase III alle 5,5 s ein telegraphierter Laser-Sweep aus dem Kern (1,2 s Warnlinie auf den Spieler, dann 1,8 s rotierender Strahl durch die Spielerseite; andere Angriffe pausieren) | Bosse brauchen eine Eskalation zum Schluss (Checkliste Bosse: „Mehrere Phasen, zunehmend aggressiver“) | Getestet (`tools/boss.cjs`): Zustandsfolge Warnung → Sweep → Cooldown korrekt, Treffer per Strahl-Distanz |
| Respawn-Sequenz: nach Lebensverlust verschwindet das Schiff, warpt von rechts wieder ein; rote Treffer-Vignette, pulsierende Gefahren-Vignette bei letztem Leben | Treffer müssen eindeutig sein und Erholung erlauben (Shmup-Konvention) | Klarer Moment nach jedem Treffer, Gefahr spürbar |
| iOS-Audio robust: Unlock in touchend/click/keydown + Silent-Buffer, Resume nach App-Wechsel. Top-5-Highscore-Tabelle im Game-Over (eigener Eintrag hervorgehoben) | iOS Safari startet Web Audio nur in bestimmten Gesten; Wiederspielwert | Ton startet zuverlässig, Ranking motiviert |
| **Bugfix**: „MENU“ im Game-Over per Enter startete sofort neues Spiel (gleiches Enter wurde im Menü erneut als Start gewertet) → 0,3 s Eingabesperre nach Menüwechsel | Gefunden durch Tastaturtest in `tools/boss.cjs` | Navigation korrekt (`menu` erreicht) |

## Runde 7 (15:24–15:45)
| Was | Warum | Ergebnis |
|---|---|---|
| Produktions-Build verifiziert: `npm run build` + `vite preview` mit Desktop-, iPhone- und Multitouch-Test; Manifest & Icons werden ausgeliefert | Anforderung „spielbar als statischer Build“ | Alle Tests grün auf dem statischen Build |
| Kombo-Timer-Leiste unter dem Multiplikator | Kombo-System war unsichtbar – man wusste nicht, wann die Kette reißt | Spieler sieht, wie viel Zeit bis zum nächsten Abschuss bleibt |
| Einstellungen im Pause-Menü: Screenshake an/aus (Barrierefreiheit), Grafik Auto/High/Low (persistent in localStorage); Erststart-Hinweise „DRAG TO MOVE / HOLD TO FIRE“ auf Touch; kompakte Panels für niedrige Viewports (iPhone quer) | Komfort/Qualität, Onboarding auf Mobile | Getestet per Touch (`tools/pause.cjs`): Pause-Button → Einstellung umgeschaltet |

## Runde 8 (15:26–15:50)
| Was | Warum | Ergebnis |
|---|---|---|
| Fokus-Modus: Shift (Gamepad LT) halbiert die Geschwindigkeit und blendet einen rotierenden Hitbox-Ring über dem Schiff ein (ohne Tiefentest, immer sichtbar) | Genre-Standard für präzises Ausweichen in dichten Mustern; Hitbox sichtbar machen (Jamestown) | Getestet (`tools/focus.cjs`): Geschwindigkeit 15 → 7, Ring sichtbar |
| Ein geteiltes Punktlicht blitzt bei großen Explosionen in Explosionsfarbe auf und beleuchtet umliegende Rümpfe; Trümmer haben die Rumpffarbe des zerstörten Gegners | Explosionen sollen die Szene beeinflussen (Nex Machina) | Mehr Wucht, Trümmer passen zum Gegner; konstante Lichtanzahl → keine Shader-Recompiles |
| Sektorabhängige Musik-Transposition (0/+3/−2/+5 Halbtöne) und Boss-Kernfarbe in Sektorfarbe | Progressionsgefühl auch akustisch | Jeder Sektor klingt und sieht anders aus |

## Runde 9 (15:28–15:55)
| Was | Warum | Ergebnis |
|---|---|---|
| Soak-Test (`tools/soak.cjs`, 90 s bis Boss): Heap konstant 13,6 MB, keine Fehler, Pools stabil | Qualität: Lecks/Wachstum ausschließen | Keine Lecks; Fund: Gruppen-Map wuchs unbegrenzt → wird jetzt aufgeräumt |
| Höhere Gegnerdichte: 4–9 Gruppen pro Welle (statt 3–7), stärkere Überlappung, längere Schlangen | Soak-Test zeigte oft nur 0–2 Gegner gleichzeitig | Wellen wirken voller, Druck steigt schneller |
| Flügelspitzen-Lichtspuren (eigene Ribbon-Klasse, 1 Draw Call je Spur, Alpha-Verlauf, driften mit dem Scrolling); Spieler darf nicht mehr unter die HUD-Leben fliegen | Geschwindigkeitsgefühl + Banking wird durch die Spuren nachgezeichnet | Bewegung liest sich flüssiger, HUD bleibt frei |

## Runde 10 (15:31–16:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Attract-Modus im Startmenü: Demo-Formationen fliegen im mittleren Band hinter dem Logo, das Schiff jagt sie automatisch (ohne SFX, ohne Score/Drops) | Erster Eindruck – das Menü zeigt sofort, worum es geht | Menü lebt; Gegner kreuzen nicht den Menütext |
| PWR 5 „MAX“: goldene, durchschlagende Schüsse (ein Treffer pro Gegner dank Hit-Flash-Sperre, nicht durch den Boss), Instanz-Farben im Bullet-Pool | Höchste Waffenstufe muss sich besonders anfühlen | Sichtbarer Unterschied Cyan → Gold |
| Kombo-Meilensteine x2/x4/x8 mit Callout und aufsteigendem Chime | Kombo-System hörbar & feierlich machen | Klare Belohnungsmomente |
| Logo-Glow nachjustiert (Emission 1.25 ± 0.2) | Glow war nach Runde 0 zu schwach geraten | Leuchtendes, aber lesbares 3D-Logo |

## Runde 11 (15:35–16:05)
| Was | Warum | Ergebnis |
|---|---|---|
| Schadenszustände: Spinner/Gunships/Lancer unter 50 % HP qualmen (eigenes Rauch-Partikelsystem mit Normal-Blending) und sprühen Funken; Boss ab Phase II mit Feuer-/Rauchaustritten | Treffer-Fortschritt bei zähen Gegnern sichtbar machen | Spieler sieht, dass ein Gegner kurz vor dem Ende ist |
| Rand-Warnungen: blinkende Magenta-Chevrons am linken Rand für noch nicht sichtbare schwere Gegner | Fairness – keine Überraschungen aus dem Off | Gefahren kündigen sich an |
| README mit Start/Build, Steuerungstabelle, Projektstruktur, Tests, Lizenzen | Qualität/Dokumentation | — |

## Runde 12 (15:36–16:10)
| Was | Warum | Ergebnis |
|---|---|---|
| Zweiter Boss **HIVE CARRIER** (abwechselnd mit VOID TITAN): hexagonaler Panzerring mit Stacheln, Streben, 6 rotierenden Pods. Angriffe: Pods feuern reihum gezielt, setzt Dart-Schwärme aus, rotierende Ringsalven mit Lücke zum Durchfliegen, Phase III zusätzlich Laser-Sweep | Bossvielfalt über lange Runs (Checkliste Bosse); Lücken-Ringe = lesbares, faires Muster | Getestet (`tools/carrier.cjs`, Welle 12): Auftritt, Pods, Ringe, Sweep; Boss-Name in Warnung, Leiste und Sieg-Banner |
| Boss-Code verallgemeinert (Kern-Offset, Typ, Name pro Modell; Turmausrichtung über Weltposition) | Grundlage für weitere Bosse | VOID TITAN unverändert (Regressionstest `tools/boss.cjs` grün) |

## Runde 13 (15:39–16:15)
| Was | Warum | Ergebnis |
|---|---|---|
| Warp-Sprung bei Sektorwechsel: Sterne bis 15× schneller, Licht-Streifen über die ganze Breite, FOV-Kick (+6°), eigener Warp-Sound | Sektorwechsel soll sich wie eine Reise anfühlen | Getestet (`tools/warp.cjs`): FOV 38 → 41,6°, Streifen sichtbar |
| Kamera-Dynamik: leichtes Mitrollen mit vertikaler Schiffsbewegung, FOV-Puls bei Bomben | Mehr Kino-Gefühl in der 2.5D-Perspektive | Kamera wirkt lebendig, ohne die Spielebene zu verzerren |
| Power-up-Magnet (Sog im Radius 5,5) + Auto-Pause bei Fokusverlust und Drehung ins Hochformat (Touch) | Komfort; auf dem iPhone kein unbemerkter Tod beim App-Wechsel/Drehen | Regressionstests (Touch, Boss) grün |

## Runde 14 (15:41–16:20)
| Was | Warum | Ergebnis |
|---|---|---|
| **Bugfix Option-Drohnen**: stand das Schiff still (z. B. am Rand), fror die Flugbahn ein und die Drohnen hingen bis zu 10 Einheiten entfernt an alten Bahnpunkten → Drohnen folgen jetzt mit Feder-Verzögerung festen Formationsplätzen neben dem Schiff | Im iPhone-Screenshot entdeckt, per Debug-Lauf bestätigt | Drohnen lösen sich nie mehr vom Schiff, wirken trotzdem „nachziehend“ |
| **Auto-Fire auf Touch** (Standard an, im Pause-Menü umschaltbar); FIRE-Button wird zu gedimmtem „AUTO“, Onboarding-Hinweis passt sich an | Der rechte Daumen verdeckte das Schiff im rechten unteren Bereich; mobile Shmups feuern üblicherweise automatisch | Rechter Daumen frei, nur Bewegung + Bombe nötig |
| Rechter Bewegungsrand vergrößert (Desktop 2,6 / Touch 3,4 Einheiten) | Schiff wurde rechts abgeschnitten, auf dem iPhone zusätzlich durch Notch/Ecken | Schiff immer vollständig sichtbar |

## Runde 15 (15:44–16:25)
| Was | Warum | Ergebnis |
|---|---|---|
| Score-Kristalle: jeder Abschuss wirft 1–8 goldene 3D-Kristalle aus (Boss 40), die nach kurzem Ausstoß zum Schiff fliegen; +10 je Kristall, Einsammel-Ton steigt in der Tonhöhe bei schneller Folge | Belohnungs-„Regen“ wie Söldner-X/Sine Mora – sehr befriedigendes Feedback | Instanziert (1 Draw Call, 160 Slots), keine Allokationen pro Frame |
| Neue Formationen: **Looping-Staffel** (6 Darts fliegen einen vertikalen Looping) ab Welle 3, **Minenwand** mit Lücke ab Welle 5 (Wand-Minen ohne Ringsalve) | Mehr Muster-Vielfalt, Raum-Puzzles statt nur Geschosse | Lesbare neue Situationen |
| Phasenmarker (33 % / 66 %) in der Boss-Leiste | Spieler sieht, wann die nächste Bossphase kommt | — |

## Runde 16 (15:47–16:30)
| Was | Warum | Ergebnis |
|---|---|---|
| Schwierigkeitswahl im Menü (◀ EASY / NORMAL / HARD ▶, Pfeiltasten oder Tap, persistent): skaliert Gegner-HP/Feuerrate/Geschosstempo (×0.72/1/1.3), Leben (5/3/2) und Score (×0.7/1/1.5); Stufe im Game-Over angezeigt | Zugänglichkeit für Einsteiger, Herausforderung für Profis | Getestet (`tools/diff.cjs`): Tap wechselt Stufe ohne Spielstart, HARD startet mit 2 Leben |
| Günstigerer Nebel-Shader auf Touch-Geräten (3 statt 4 Oktaven, kein volles Domain-Warping → ~12 → ~4 Noise-Auswertungen pro Pixel) | Vollbild-Shader ist auf dem iPhone der größte Füllraten-Posten nach Bloom | Weniger GPU-Last, optisch kaum Unterschied |
| Live-„NEW HIGHSCORE“-Banner mit Chime, sobald der alte Rekord fällt | Motivation im Moment des Erfolgs | — |

## Runde 17 (15:48–16:35)
| Was | Warum | Ergebnis |
|---|---|---|
| Bullet-Cancel: Abschuss von Gunship (r=7), Lancer/Spinner (r=4,5) sowie jeder Boss-Phasenwechsel und Bosstod verwandeln Feindgeschosse in heimkehrende Score-Kristalle | Ketsui/DoDonPachi-Prinzip: Gefahr wird zur Belohnung, schwere Gegner zuerst zu jagen lohnt sich | Phasenwechsel räumen den Bildschirm spektakulär |
| Todes-Kamera: nach dem letzten Leben fährt die Kamera in ~2 s auf die Trümmerwolke (Slow-Mo bleibt), Drohnen verschwinden mit dem Schiff | Ein würdiger „Signal Lost“-Moment statt abruptem Panel | Getestet (`tools/boss.cjs` → `shots/death.png`) |
| Erz-Asteroiden: jeder dritte Asteroid trägt goldene Kristallspitzen und wirft 5 statt 1 Kristall | Asteroiden bekommen einen Grund, sie abzuschießen; mehr 3D-Detail | — |

## Runde 18 (15:51–16:40)
| Was | Warum | Ergebnis |
|---|---|---|
| Arcade-Initialen: wer in die Top 5 kommt, gibt ein 3-stelliges Callsign ein (Tippen, ↑/↓/←/→, Gamepad, Touch: Slot antippen = Buchstabe weiter, OK); letzter Name wird vorgeschlagen; Tabelle zeigt Namen | Klassisches Arcade-Gefühl, Wiederspielwert | Getestet (`tools/initials.cjs`): „CVF“ gespeichert, Fokus danach auf RESTART |
| Schild als Fresnel-Energieblase mit wandernden Bändern (Shader) statt Drahtgitter | Wireframe wirkte billig; Schild-Zustand muss sofort erkennbar sein | Deutlich hochwertigere Optik |
| Power-ups mit eigenen Silhouetten: Waffe = Kristall, Schild = Kugel, 1UP = Herz, Bombe = Stachelkugel; Herz/Bombe heller | Unterscheidbarkeit auch ohne Farbwahrnehmung | Lesbarkeit verbessert |

## Runde 19 (15:55–16:45)
| Was | Warum | Ergebnis |
|---|---|---|
| Chromatische-Aberration-Puls (eigener ShaderPass vor dem Output) bei Spielertreffer, Bombe und Bosstod; Pass ist nur aktiv, solange der Effekt läuft, und folgt der Screenshake-Einstellung | Treffer-Wucht (Game-Feel-Recherche: Kamera/Post-Effekte), ohne Dauerkosten auf dem iPhone | Getestet: Pass aktiv bei caK 0.88, danach wieder aus |
| Großkampfschiff-Wrack (prozedural, ~1 Draw Call Rumpf + Lichter + Triebwerke) zieht alle 35–60 s im Mittelgrund vorbei | Maßstab & Tiefe – die 2.5D-Welt wirkt größer (Sine Mora/R-Type-Hintergründe) | Silhouette mit Positionslichtern, stört die Spielebene nicht |
| „NO DAMAGE“-Bonus (+20 000 × Stufenfaktor), wenn ein Sektor inkl. Boss ohne Treffer geschafft wird | Belohnt Meisterschaft (Checkliste Score-Tiefe) | — |

## Runde 20 (15:57–16:50)
| Was | Warum | Ergebnis |
|---|---|---|
| Performance-Audit (`tools/perf.cjs`): Render-Statistik zählt jetzt alle Passes pro Frame (vorher nur den letzten Composer-Pass) | Messfehler entdeckt: `renderer.info` meldete 1 Draw Call | Volle Szenen: ≤ ~95 Draw Calls inkl. ~12 Bloom-Passes, ~20k Dreiecke, 0,2–0,6 ms CPU/Frame |
| Shader-Vorkompilierung beim Start: alle versteckten Pools, Bosse, Laser, Schild, Kristalle, Post-Passes werden einmal kompiliert (42 statt 25 Programme beim Start) | Auf iOS ruckelt es, wenn ein Material zum ersten Mal gerendert wird (Bossauftritt, erster Laser) | Keine Kompilier-Hänger mitten im Spiel |
| Logo-Glow minimal reduziert | Halo überstrahlte auf Desktop leicht | — |

## Runde 21 (16:00–16:55)
| Was | Warum | Ergebnis |
|---|---|---|
| Elite-Gegner ab Welle 8 (25 %, ab Welle 14 40 % der Darts/Spinner): metallischer Plattenkäfig um den Rumpf, Treffer sprühen Cyan-Funken auf der Panzerung, Platten platzen mit Trümmern ab, ×1,6 Punkte | Späte Wellen brauchen neue Reize statt nur höherer Zahlen | Getestet (`tools/elite.cjs`): Panzerung 4/10, sichtbar und abschießbar |
| Hauptlicht übernimmt 25 % der Sektorfarbe | Sektorstimmung auch auf den 3D-Modellen, nicht nur im Nebel | Konsistentere Farbstimmung |
| „TOP PILOTS“ (Top 3 mit Callsign) im Startmenü | Highscore-Jagd sichtbar machen | — |

## Runde 22 (16:01–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| CONTINUE im Game-Over (ab Welle 2): weiter ab der Welle, in der man fiel, Score auf 0, mind. PWR 2, Sektor-Musik passend; Anzahl Continues in der Statistik | Spieler sollen spätere Sektoren/Bosse erleben können (moderne Shmup-Konvention) | Getestet (`tools/continue.cjs`): Welle 4, Score 0, PWR 2 |
| HTML-Lade-Splash „COUNTERVOID“, blendet nach dem ersten Frame aus | Kein schwarzer Bildschirm während JS/Fonts laden (mobil) | — |
| Qualitäts-Checkliste in RESEARCH.md mit Status versehen | Nachvollziehbarkeit | Alle Punkte erfüllt, iPhone-Hardware-Messung als offene Einschränkung dokumentiert |

## Runde 23 (16:02–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Hall-Bus: generierte Stereo-Impulsantwort (2,2 s) per ConvolverNode, Sends von SFX (35 %) und Musik (25 %) | Synth-Sounds klangen trocken; Raum gibt Explosionen Gewicht | `tools/audio.cjs`: AudioContext läuft, keine Fehler |
| Stereo-Panorama: Explosionen und Treffer werden nach Bildschirm-x gepannt | Akustische Ortung, Sound „sitzt“ am Ereignis | — |
| Musik: Lead-Motiv (verstimmte Doppel-Säge mit Filterhüllkurve) in jedem zweiten 4-Takt-Zyklus als Call & Response über dem Arpeggio | Musik wiederholte sich zu schnell | Mehr Abwechslung ohne Samples |
| Bugfix: Fokus nach Initialen-Eingabe jetzt synchron auf RESTART (vorher 30 ms verzögert → schnelle Eingabe landete falsch); Boss-Test navigiert gezielt zu MENU (CONTINUE-Button neu) | Regressionstest schlug an | Tests grün |

## Runde 24 (16:05–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Mini-Boss **WARDEN** in Welle 3/9/15…: übergroßes Gunship (×1,9, 140 HP × Stufe), wechselt rotierende 16er-Fächer und gezielte 5er-Salven, eigene Boss-Leiste, Warnbanner; Tod mit Bullet-Cancel, 20 Kristallen, 2 Power-ups | Spannungsspitze in der Sektormitte (Pacing wie Gradius/R-Type Mid-Bosse) | Getestet (`tools/warden.cjs`): Leiste, Abschuss, Drops |
| Sektor-Fortschritt im HUD: 6 Rauten (Wellen, Warden orange, Boss magenta), erledigt/aktuell markiert | Spieler weiß, wann Warden/Boss kommen | — |
| Bomben-Anzahl direkt auf dem Touch-Button („BOMB 2“) | Mobil schaut man nicht nach oben rechts | — |
| Hit-Flash nach Gegnergröße abgestuft (Darts 3 → Warden 0,45), Lade-Telegraph beim Warden halbiert | Dauerfeuer ließ große Rümpfe komplett weiß überstrahlen | Warden bleibt unter Beschuss als Modell lesbar |

## Runde 25 (16:07–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Regressions-Suite `tools/all.sh` (12 Playwright-Tests: Smoke Desktop/iPhone, Multitouch, Boss, Carrier, Lancer, Warden, Continue, Initialen, Schwierigkeit, Audio, Overdrive, Soak) | Viele Features → Regressionen müssen in einem Lauf auffallen | Alle grün |
| **Overdrive**: eingesammelte Kristalle füllen eine Gold-Leiste unter PWR; voll → 6 s Overdrive (Feuerrate ×1,67, alle Schüsse gold & durchschlagend, goldene Flügelspuren, Funkenaura, Banner + Sound) | Kristalle bekommen spielerische Bedeutung; Belohnungsschleife Abschuss → Kristalle → Machtspitze (ohne Extra-Taste, mobilfreundlich) | Getestet (`tools/overdrive.cjs`) |

## Runde 26 (16:13–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Prozedurale Reflexions-Umgebung: dunkle Kugel mit Leuchtpanelen (Weiß-Key, Cyan- & Magenta-Rim, kühler Boden) → PMREM als `scene.environment` (Intensität 0,55) | Metallische, flat-shaded Rümpfe wirkten ohne Reflexionen matt; Umgebungslicht in den Stilfarben verankert die Modelle in der Szene | Kantenreflexe auf Schiffen und Bossen, keine zusätzlichen Draw Calls |
| **Regression behoben**: Logo-Glow war seit Runde 20 verschwunden (Emission 1,1 lag unter der Bloom-Schwelle 0,85 nach Tonmapping) → 1,25 ± 0,1 | Im Attract-Screenshot entdeckt | Logo glüht wieder stabil |

## Runde 27 (16:20–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Logo-Intro: bei jedem Menü-Aufruf fliegt das 3D-Logo in 1,3 s aus 60 Einheiten Tiefe mit 1,5 Drehungen ein (ease-out) | Erster Eindruck – der Titel „kommt an“ | — |
| Erststart-Steuerungshinweis auf Desktop (einmalig, 3,5 s) | Onboarding ohne Tutorial-Screen | — |
| Score zählt im Game-Over in 1,1 s hoch | Abschlussmoment mit Gewicht | Regressionstests (Boss, Initialen, Touch) grün |

## Runde 28 (16:22–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| 4× MSAA im Composer-Rendertarget auf Desktop (WebGL2), Touch-Geräte ohne (hohe DPR, Füllrate) | Post-Processing umgeht das Renderer-AA → Treppenkanten an Rümpfen und Lasern | Deutlich glattere Kanten auf Desktop |
| Oberer Bewegungsrand 2,7 Einheiten | Geneigtes Schiff ragte in die rechte HUD-Spalte (Leben/PWR) | HUD bleibt lesbar |

## Runde 29 (16:23–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Zwei Geschoss-Looks aus einem Logik-Pool: schnelle gezielte Schüsse (Darts, Spinner, Gunship-Fächer, Boss-Türme, Carrier-Pods, Warden-Salven) als ausgerichtete pinke **Nadeln** (+15 % Tempo, kleinere Hitbox), Ringe/Spiralen/Fächer als runde orange **Orbs** mit weißem Kern | Recherche-Regel: verschiedene Muster dürfen nicht dasselbe Sprite teilen – Spieler erkennt sofort „schnell & gezielt“ vs. „langsam & flächig“ | `tools/needles.cjs`: 7 Nadeln / 14 Orbs korrekt gerendert |
| Adaptive Qualität schaltet als ersten Schritt das MSAA ab; `?noaa` für Tests | Software-Rendering zeigte 10 → 7 fps durch MSAA; schwache Desktop-GPUs sollen genauso profitieren | Boss-/Carrier-Tests wieder schnell |
| Chromatische Aberration halbiert | Treffer-Moment war zu heftig (Lesbarkeit) | — |

## Runde 30 (16:31–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| STYLEGUIDE ergänzt: Gefahren-Sprache (Nadel/Orb/Warnlinie/Chevron/Telegraph/Elite/Schaden), Gold-Regel für Belohnungen, Power-up-Silhouetten, Sektor-Paletten, Dosierung der Post-Effekte | Die visuelle Identität ist über 30 Runden gewachsen – Regeln müssen dokumentiert sein | Styleguide deckt den aktuellen Stand ab |
| Nadel-Geschosse heller (×2,7) | Im Bloom-Screenshot etwas blass | Besser lesbar |
| Pause-Menü zeigt Stufe, Welle und Punkte | Orientierung beim Wiedereinstieg | Getestet per Touch (`tools/pause.cjs`) |

## Runde 31 (16:32–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Kontinuierliche dynamische Auflösung auf Touch-Geräten: alle 2 s Pixel-Ratio ±0,25 (1,0–2,0) je nach gemessener Framerate (< 54 fps runter, > 59 fps bis zu 4× hoch), Bloom nur als letzte Stufe aus | Ziel „stabile 60 fps iPhone“: lieber minimal weicheres Bild als Ruckeln; einmalige Qualitätsstufe war zu grob | `tools/drs.cjs` (iPhone-Viewport, unter Software-Last): 2,0 → 1,75 → 1,5 → 1,25 → 1,0 → Bloom aus, keine Fehler |

## Runde 32 (16:33–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Sieg-Fanfare (Square-Arpeggio + Bass) nach Boss- und Warden-Abschuss, absteigendes „Signal Lost“-Motiv beim Game Over | Akustische Höhepunkte an den emotionalen Wendepunkten | `tools/audio.cjs`: läuft fehlerfrei |
| Musik-Ducking während Warnsirene, Fanfare und Game-Over | Wichtige Signale sollen nicht in der Musik untergehen | — |
| Spezialtests laufen mit `noaa` (Smoke-Test behält MSAA) | Headless-Timing seit MSAA zu knapp | Warden/Boss wieder grün |

## Runde 33 (16:35–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Gnaden-Drop: nach Lebensverlust (Waffe −1) fliegt 1,6 s später ein Waffen-Power-up von links herein (bis PWR 3) | Abwärtsspirale nach einem Treffer vermeiden – fairer Wiedereinstieg | `tools/mercy.cjs`: Drop vorhanden |
| „SOUND ON/OFF“-Popup bei Taste M | Sofortiges Feedback für eine unsichtbare Aktion | — |

## Runde 34 (16:36–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| README auf aktuellen Stand (Inhalte, Systeme, Tests, Performance-Maßnahmen), Kurzüberblick oben in diesem Protokoll | Dokumentation muss den Stand nach 30+ Runden abbilden | — |

## Runde 35 (16:39–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| `prefers-reduced-motion`: Screenshake + Aberration standardmäßig aus (eigene Einstellung hat Vorrang), Blink-/Puls-Animationen im UI beruhigt | Barrierefreiheit (Bewegungsempfindlichkeit) | `tools/motion.cjs`: shake=false bei reduzierter Bewegung |

## Runde 36 (16:40–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| HUD-„Bump“: Leben, Bomben und PWR skalieren/leuchten bei jeder Änderung kurz auf; Bomb-Button bei 0 Bomben stark gedimmt | Zustandsänderungen sollen im Augenwinkel wahrnehmbar sein | Tests (Mercy, Touch, Smoke) grün |

## Runde 37 (16:41–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Überlauf-Belohnungen: Schild bei aktivem Schild +1500, 1UP bei 5 Leben +5000, Bombe bei 5 Bomben +1000 (mit Multiplikator) | Power-ups sollen nie wertlos sein | `tools/overflow.cjs`: +7900 Punkte, Limits eingehalten |
| Graze-Meilensteine alle 25 Grazes mit Callout und Bonus (Grazes × 20) | Graze-System sichtbarer belohnen | — |

## Runde 38 (16:42–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Game-Over-Statistik um Trefferquote (Treffer/abgefeuerte Schüsse, Durchschlag zählt einmal je Treffer) und höchsten Multiplikator erweitert | Konkrete Verbesserungsziele für den nächsten Run | Initialen-/Smoke-Test grün |

## Runde 39 (16:47–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Warden-Kampf mit Boss-Musik (138 BPM, andere Akkordfolge), danach zurück auf Normal | Mini-Boss soll sich auch akustisch als Höhepunkt anfühlen | Warden-Test grün |
| Abschlussprüfung: statischer Build + Preview (Desktop/iPhone/Touch) und komplette Suite (16 Tests) grün | Abbruchbedingung: Start ohne Konsolenfehler | — |

## Runde 40 (16:48–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Apple-Touch-Icon in iOS-Standardgröße 180×180 (aus `icon.svg` gerendert), Manifest mit `id` und 180er-Icon | Sauberes Homescreen-Icon auf dem iPhone, stabile PWA-Identität | Build enthält `icon-180.png`, Smoke-Test grün |

## Runde 41 (16:49–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Test-Screenshots (`shots/`) aus dem Repo genommen und ignoriert; kuratierte Bilder in `docs/` im README | Repo blähte sich mit jedem Testlauf auf | Schlankes Repo, README mit Bildern |

## Runde 42 (16:48–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Gamepad-Rumble (`vibrationActuator.playEffect('dual-rumble')`) für alle Haptik-Ereignisse (Treffer, Bombe, Power-up, Tod), Stärke nach Ereignisdauer | Haptik-Feedback aus dem Ideen-Pool – iOS Safari unterstützt `navigator.vibrate` nicht, Gamepads schon | Fehlerfrei, ohne Gamepad wirkungslos |

## Runde 43 (16:49–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Vollbild: Taste F (Desktop), auf Touch-Geräten wird beim Spielstart Vollbild angefragt (Android; iOS über PWA „Zum Home-Bildschirm“); Mauszeiger im Spiel ausgeblendet | Anforderung „Vollbild-fähig“ auch außerhalb der PWA; Cursor störte über der Spielfläche | Touch-, Smoke- und Boss-Tests grün (Vollbild-Anfrage scheitert headless still) |

## Runde 44 (16:50–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Musik wird im Pause-Menü auf ~20 % abgesenkt und beim Fortsetzen weich wieder eingeblendet (auch beim Verlassen ins Menü zurückgesetzt) | Pause soll sich als Pause anfühlen, ohne Stille-Bruch | Pause- und Audio-Test grün |

## Runde 45 (16:54–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Dezente Versions-/Credit-Zeile im Startmenü (auf niedrigen Viewports ausgeblendet) | Identität/Abschluss | Smoke-Test grün |
| Finale Verifikation: `npm run build` + 16 Playwright-Tests grün | Abbruchbedingung | — |

## Runde 46 (16:55–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| Graze-Ring: kleiner Cyan-Schockring am Schiff bei Beinahe-Treffern (max. alle 0,15 s) | Graze-Feedback war nur Funken + leiser Ton | Smoke-Test grün |

## Runde 47 (16:57–17:00)
| Was | Warum | Ergebnis |
|---|---|---|
| README „Bekannte Einschränkungen“ (iPhone-Hardware nicht gemessen, Headless-FPS, iOS-API-Grenzen, Autoplay) + `<noscript>`-Hinweis | Ehrliche Dokumentation des Stands | Smoke-Test grün |

## Runde 48 – Nutzer-Feedback (eine Iteration)
| Was | Warum | Ergebnis |
|---|---|---|
| **Weniger Schüsse**: Spieler feuert 1/2/3/3 Bolzen je Stufe (statt bis zu 7), Feuerrate 0,135 s statt 0,09 s, dafür mehr Schaden pro Bolzen; Drohnen nur jeden 3. Tick, Raketen seltener. Gegner feuern 40–70 % seltener mit kleineren Salven (Gunship 3–5 statt 5–7, Ringe 8–18 statt 12–26), Boss-Muster ausgedünnt, Boss-HP angepasst | Feedback: „wie Schrotflinte“, Treffer nicht zuordenbar, Gegner schießen zu viel | Jeder Schuss einzeln lesbar |
| **Gespiegelt**: eigenes Schiff links, schießt nach rechts, Gegner kommen von rechts (Canvas horizontal gespiegelt, Logo/Score-Popups/Stereo/Steuerung entsprechend korrigiert) | Feedback: klassische Shmup-Richtung gewünscht | Touch- und Tastatursteuerung stimmen mit dem Bild überein (Tests grün) |
| **Größeres Spielfeld, kleinere Schiffe**: Kamera 30 → 40 Einheiten Abstand (~33 % mehr Fläche), Spielerschiff ×0,85, Schiffs-, Gegner- und Geschosstempo mitskaliert; Formationen bleiben unter der HUD-Zeile | Feedback: Abstand zu klein | Mehr Raum zum Ausweichen |
| **Detailliertere große Gegner**: Gunship mit Rückenkamm, Pfeilfinnen, Triebwerksgondeln mit Ringen, Deck-Greebles, Antenne, Brückenkuppel, Lichtleisten; VOID TITAN mit Panzerbändern, Flügelplatten und -dornen, Triebwerksblock mit 3 Düsen, Antennentürmen, Sensorschüsseln, Kernkragen, Fensterreihen; HIVE CARRIER mit 12 Segmentblöcken, Kern-Käfig, Sensormasten, Segmentlichtern | Feedback: große Gegner zu grob | Deutlich mehr Silhouetten- und Oberflächendetail |

## Runde 49 – Nutzer-Feedback (eine Iteration)
| Was | Warum | Ergebnis |
|---|---|---|
| **Feindgeschoss-Obergrenze** gleichzeitig auf dem Schirm (16 + 2 × Welle, max. 34; Boss 46); flachere Schwierigkeitskurve (+7 % statt +12 % pro Welle); Gunships erst ab Welle 7 im normalen Pool; Drohnen feuern abwechselnd jeden 4. Tick, Raketen einzeln und seltener | Feedback: nach dem WARDEN immer noch zu viele Schüsse | Soak Welle 4–6: max. 20 Feindgeschosse |
| **Eintritts-Schutz**: Gegner sind unverwundbar, bis sie 2,5 Einheiten im Bild sind (Schüsse fliegen durch, Raketen/Bomben ignorieren sie) | Feedback: kleine Gegner wurden schon beim Eintritt zerstört | Formationen fliegen sichtbar ein |
| **Hellere Gegner**: Rumpffarben, Eigenemission und Detailteile deutlich aufgehellt (eigenes Detailmaterial statt des dunklen Spielermaterials), auch Bosse | Feedback: Gegnerschiffe zu dunkel | Klar lesbar vor dem Hintergrund |
| **Ruheposition**: ohne horizontale Eingabe gleitet das Schiff auf eine Ruhebahn ~24 % (Touch 30 %) ins Bild; Start dort | Feedback: Touch-Stick überdeckte das Schiff am linken Rand | Schiff steht frei rechts neben dem Stick |

## Runde 50 – iPad-Anpassung
| Was | Warum | Ergebnis |
|---|---|---|
| Tablet-Erkennung (Touch + kürzere Bildschirmseite ≥ 600 px): Kamera 45 % weiter weg → größeres Spielfeld, Schiffe kleiner | Feedback: auf dem iPad Spielfeld größer, Schiffe kleiner | iPad Pro 11 quer: Feldbreite 52,5 statt 47 Einheiten, Feld deutlich höher |
| Alle Tempi (Schiff, Gegner, Geschosse) skalieren mit der Feldgröße (`fieldK`) | Größeres Feld darf sich nicht träge anfühlen | Gleiche Durchflugzeiten auf allen Geräten |
| iPad-Ruheposition am linken Rand (7 % statt 30 %), schmalerer Randabstand; oberer Rand proportional zur Feldhöhe (15 %) | Stick sitzt auf dem iPad nur in der Ecke unten links und verdeckt das Schiff nicht; Schiff darf nicht unter die Score-Anzeige | Smoke-Test um iPad-Viewport erweitert, Suite grün |
| iPad startet mit Pixel-Ratio 1,5 (dynamische Auflösung regelt nach) | Großer Bildschirm = hohe Füllrate | — |

## Runde 51 – Score-Kristalle weniger ablenkend
| Was | Warum | Ergebnis |
|---|---|---|
| Kristalle fliegen nicht mehr zum Schiff, sondern steigen auf und fliegen in ~0,5 s zur Overdrive-Leiste oben (Leiste pulsiert bei Ankunft) | Feedback: auf das Schiff zufliegende Objekte wirkten wie Raketen. Regel jetzt: was auf dich zukommt = Gefahr, was nach oben wegfliegt = Belohnung | `tools/gems.cjs`: Flugbahn nur nach oben, Punkte korrekt gutgeschrieben |
| 1 Kristall pro Abschuss (WARDEN 3, Boss 5) mit gebündeltem Wert statt 2–40 einzelner | Weniger Objekte auf dem Spielfeld | Punkte und Overdrive-Füllung unverändert |
| Kleiner (Hälfte), ohne Bloom-Glühen, halbtransparent | Belohnung erkennbar, ohne den Blick zu ziehen | — |
| Bullet-Cancel erzeugt keine Kristalle mehr: Feindgeschosse lösen sich in einem kurzen Funken auf, Punkte direkt gutgeschrieben | Zweite Welle fliegender Objekte entfällt | — |

## Runde 52 – Flacker-Fix & größeres Desktop-Feld
| Was | Warum | Ergebnis |
|---|---|---|
| **Bugfix Schild**: Die Schild-Blase war ein flachgedrücktes Ellipsoid (Tiefe 0,6), das um zwei Achsen taumelte – sichtbar als große, kippende, flackernde Platte um das Schiff. Jetzt eine ruhige, am Schiff ausgerichtete Blase; Animation nur noch im Shader (sanftes Atmen, langsames Band) | Feedback: „großes Rechteck flackert um das Schiff, nach dem ersten Warden“ – der Warden lässt oft einen Schild fallen | Screenshots über mehrere Frames: ruhige Blase |
| Neuer Test `tools/nan.cjs`: kein beleuchtetes Mesh darf ungültige oder Null-Normalen haben | Ausgeschlossen, dass NaN-Pixel über den Bloom flackernde Blöcke erzeugen (zweiter Verdacht) | Grün |
| Desktop-Spielfeld 30 % größer (Kamera weiter weg), Tempi skalieren mit | Feedback: Spielfeld größer, Schiffe kleiner auch auf dem Desktop | Feldbreite 47,5 → 62 Einheiten |

## Runde 53 – Kein Bild-Wippen
| Was | Warum | Ergebnis |
|---|---|---|
| Kamera folgt nicht mehr der Schiffshöhe und rollt nicht mehr bei vertikaler Bewegung (Screenshake bei Treffern bleibt) | Feedback: Bild wippt beim Auf- und Abfliegen | `tools/nobob.cjs`: Kamera-Abweichung 0 bei Hoch/Runter |
