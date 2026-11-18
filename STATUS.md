# Kumobeat: where we are

Handover note, updated at the end of 18 November 2026. Read this first when picking the project back up. The plan is in
[DESIGN_PLAN.md](DESIGN_PLAN.md), the structure in [ARCHITECTURE.md](ARCHITECTURE.md), the step list in
[BUILD_STEPS.md](BUILD_STEPS.md) and settled choices in [DECISIONS.md](DECISIONS.md).

## In one paragraph

Kumobeat composes music live in fifteen styles and lets you steer it. Press Play and a piece starts in about a second;
energy and mood (and, under More controls, each time round, variation and the hook sound) change it from the next bar line. Pieces don't loop: each time
round is a new chapter, and every piece takes its own shape. A new piece or style morphs in over eight bars like a DJ
mix. You can react to a moment (love, groove, calm, samey, wrong), turn a like dial as you listen, stay in a section, keep a piece (it reopens where you kept it) and record what you hear as
a mastered WAV and MIDI. In the author's words it has gone from "telephone music" to "starting to sound like real
music", and the variation (the random-sheet idea applied to sound) is "absolutely key". This is the toy, Phase 1 of
the plan.

## The logo

In `public/brand/` (made by `tools/make-logo.py`, see its README): the logo, icons and a share card that shows when a
link to the toy is posted.

## Starting it

```
cd ~/Claude/Music
npm run dev
```

Then open **http://localhost:5180/** in Firefox: the toy. (If the dev server was left running from before, stop it
and start it again so it picks up the latest files.)

**In the toy**, all changes land on the next bar line and are marked ahead on the timeline. Play stands alone, the
responses sit in one group beside it, and the less used controls are folded under **More controls** (it remembers
whether you left it open). Hover over a button or style for what it does.

| Control | Key | What it does |
|---|---|---|
| Play / Stop | Space | Starts a piece in the chosen style |
| Styles (Dance, Hip-hop, Mellow, Pop & global), Surprise me | | A new piece in that style, morphed in over eight bars |
| Another one | N | A new piece in the same style, morphed in: the best of six candidates by craft and your taste (one in five explores) |
| Reactions: ♥ Love, ⚡ Groove, ≈ Calm, zz Samey, ! Wrong | 1–5 (L for Love) | A coloured badge on the timeline at that moment, each meaning something different to the taste model. Samey also makes the piece change more each time round; Wrong saves the bar's notes and chord so the harmony checks can learn what grates |
| Like dial (beside the timeline) | ↑ ↓ | Turn it as you listen: a green line on the timeline follows it. Read with a 1.5 s delay (people react late) per section; when a piece ends it says where you peaked, and the taste model learns which kinds of section lift you |
| Stay here / Move on | S | Loops the section you're in, still varying, until pressed again |
| ＋ Keep | K | Adds the piece, your settings and where you were to the Kept list; click one to play it from there |
| Build & drop (More controls) | B | A two-bar build from the style's own vocabulary, then the drop or chorus |
| ● Record | R | Records what you hear; when stopped, a mastered WAV and a MIDI file to download |
| Energy | | Follows the piece, or untick "follow the piece" to drive it |
| Mood | | Dark ↔ bright: recomposes the same piece in a darker or brighter mode |
| Variation (More controls) | | Exact ↔ loose: how much each hit differs in tone, length, level and timing (default 0.7) |
| Each time round (More controls; was Evolve) | | Much the same ↔ grows and changes: how much the piece changes when it comes round again: new chords, a new shape, the tune developed, sometimes up a key (default 0.5). Each new round says what changed. Changes of piece or style always blend, whatever this is set to |
| Hook sound (More controls; now with flute, tenor sax and horns) | | The melody's instrument: the style's own, soft pluck, vibraphone, kalimba, marimba, grand piano |

**The lab pages**, for focused listening and checking (same server):

| Page | For |
|---|---|
| /lab/sketch.html | One whole composed piece per style and seed, rendered, with WAV and MIDI download |
| /lab/sounds.html | Every recorded sound, with pads and grooves |
| /lab/listen.html | Blind A/B listening tests |
| /lab/drop.html | The original build-and-drop experiment |
| /lab/sound.html, /lab/timing.html, /lab/composer.html | Phase 0 proofs |

## What exists

- **Fifteen styles, in four groups:**
  - Dance: Euro house, deep house, Afro house (a recorded percussion section on the son clave), nu-disco, UK garage
    (the two-step: skipping kick, heavy shuffle, rimshots, a bouncing bass riff), drum & bass (liquid: a recorded
    breakbeat with ghost notes and ride at 170+ BPM, a slow sub, piano chords).
  - Hip-hop: boom-bap, trap (half time, hi-hat rolls in 16ths, triplets and 32nds, a long 808).
  - Mellow: lo-fi hip-hop, bossa nova (the clave on a side stick, a bass that anticipates the beat, soft piano
    comping, vibraphone), café jazz (swung ride and brushes, a walking bass, Charleston piano, vibraphone).
  - Pop & global: Euro pop (Stromae-like dance chanson, with the Andalusian cadence), amapiano (the log drum's tune, a
    shaker throughout, woodblocks, jazzy piano), reggaeton (the dembow's 3+3+2 in drums, bass and piano), ska (the
    skank on every off-beat, a walking bass, rimshots on 2 and 4).
- **A composer:** a planner (key, mode from mood, tempo, progression, form) and five players (drums, bass, chords,
  hook, texture), built on a theory library (modes ordered by brightness, voice-leading proven smoothest, rhythm
  grammars, galant schemata). Hit craft built in: a taste of the hook in the first second, the full hook within 40
  seconds, chord tones on every strong beat of the hook, a hook colour apart from the chords.
- **Sound:** synthesised drums and synths plus recorded instruments (grand and upright piano, a drum kit, hand
  percussion, vibraphone, kalimba, marimba, trumpet, trombone, flute, tenor sax), all free licences and credited in `public/sounds/CREDITS.md`. A mixer,
  offline mastering to −14 LUFS, and analysis tools (`tools/analyse-audio.py`, `tools/squash.py`).
- **The order map in sound:** every hit and note drifts in tone, length, level and (lightly) timing, smoothly per
  player.
- **Evolution:** each time round a piece becomes a new chapter: maybe another progression, other section lengths and
  shape, a developed hook (same rhythm, new contour), or a key lift. The "Each time round" lever sets how much, and each new round says what changed.
- **Shapes:** each style's form varied by moves: a middle eight with its own chords, a breakdown to chords and hook, a
  drum break, a doubled last chorus, a shorter road. The first hook still comes within 40 seconds.
- **Harmony guards:** no accidental diminished chords, no held or on-beat avoid notes in the hook, no semitone rubs in
  voicings (ninth chords voiced rootless). A test keeps every style and mood under one rub a bar, none against the bass.
- **The live engine:** composes just in time, hands over between tempos on bar lines, morphs pieces over eight bars
  with one gliding tempo and the parts handed over in turn.
- **Proposals that get better:** each new piece is the best of six by a hit-craft critic (hook early, singable, on
  the chords, nothing jarring, comes home…) and your taste; the taste model learns from keeps, likes, recordings and
  quick skips, the five reactions and the like dial, and says what it has learned under the Kept list (with Forget
  it): what you lean towards and skip, which styles make you move, and which kinds of section lift your dial.
- **Exports:** Record in the toy (mastered WAV and MIDI of what you heard, tempo glides included); whole pieces from
  the sketch lab (WAV, and MIDI with named tracks, section markers and the intent curves).

## The author's taste so far

Transitions and evolution over build and drop; Like and Stay here over Again! and That bit! (18 Nov). Natural,
recorded sounds over synthetic ones (grand piano won 3–0); simple and direct (block chords, simple
progressions); a catchy start ("if it's dull you give up"); visual first (the timeline made build and drop make
sense); variation at 0.7 or more ("exact sounds like plastic cookie cutter stuff"); sensitive to low-end distortion on
headphones. Listens to Stromae and European music. Prefers choosing between two to describing sound.

## Design rules learned

1. **Intent, not timing:** every press snaps to a musical boundary; a tap gives a complete result.
2. **Show the future:** anything asked for is shown at once, at the bar where it will happen.
3. **Demonstrate, then narrate:** each control is shown working before it's handed over.
4. **Build, don't cut:** changes arrive in layers on musical boundaries.

## Checks

`npm run check:all` runs everything (about 12 minutes): 820 unit tests and the browser checks in headless Firefox,
including one that plays the toy end to end (32 checks: morphs, evolution, reactions, the like dial, stay, record, the
style groups, proposals…). `npm run check:sketch` renders all fifteen styles to −14 LUFS; `npm run check:sounds` plays
every recorded set. All passed at the last commit (0cde946).

## Known gaps and open questions

| Gap | Note |
|---|---|
| Not yet heard by the author | The eight new styles, the 808 and log drum, the winds, the calmer layout, and the reactions and like dial were checked by tests and screenshots, not by ear or hand |
| Builds by themselves | The evolution doesn't yet choose builds and drops on its own; the button still does |
| Morphs | Heard 18 Nov: "more flow but still not a seamless blend", OK for now. Doesn't bridge keys; two pieces in distant keys overlap for a few bars |
| Demonstrations | The "Hear an example" idea from the drop lab isn't in the toy yet |
| Critic and taste: by ear | Both built and tested by simulation; whether the critic's picks are better to the ear, and whether the taste note rings true, needs listening |
| Long play test | The engine was flawless for the 8 minutes measured; the headless harness starts very late in long runs, not yet explained |
| Balance in the new styles | Measured part by part against Euro house (18 Nov): the 808 and log drum trimmed 3 dB, the recorded snare lifted 4 dB. Still a little off: the trap pad sits about 9 dB under the hook, the reggaeton marimba 3 dB under the house hooks |
| Sound library | Added 18 Nov from Versilian's public-domain libraries: trumpet and trombone (ska's horns), flute (bossa), tenor sax (café jazz). Still missing: nylon guitar, electric piano, real room reverbs. VSCO 2 CE also has strings, clarinet, oboe and French horn, not yet used. Leads from Linux music software: the FluidR3 and MuseScore General sound fonts (believed MIT, licence to verify before use) for nylon guitar and electric piano |
| By-hand checks | Timing lab by ear; a background tab; opening a MIDI export in LMMS |
| Other listeners | The groove, the boom-bap kit and the taste for simplicity want testing with the people in their early twenties |

## Suggested next steps

1. **Listen and react** to the new styles (bossa nova, café jazz, ska, trap, garage, drum & bass, amapiano,
   reggaeton), the new tune instruments, and whether "Another one" now proposes better pieces. Try the like dial and
   the five reactions: are they easy to reach for in the moment, and does the green line feel like your signal getting
   through? Press Wrong (5) whenever something grates: each saves the clash for the harmony checks.
2. **The evolution chooses builds and drops** (and breakdowns) by itself, and morphs bridge keys.
3. **Demonstrations** of each control on first use.
4. **Player lanes:** keep this bass, new drums.
5. **A session with other listeners.**

## Where things are

```
src/core/       time, seeded randomness, noise, the order field, curves, the intent bus, the project model
src/theory/     pitch, scales and modes, chords, voicing, rhythm, schemata
src/families/   the fifteen style recipes
src/compose/    the planner, the players, the grooves, the forms and the hit-craft critic
src/engine/     scheduler, timers, build and drop, the live player
src/sound/      instruments, sampler, mixer, effects, mastering, the sound session
src/app/        routing from styles to sound, the kept library and responses, the taste model, proposals
src/export/     WAV and MIDI writers, the recorder
src/ui/         the timeline (with reaction badges and the like line), reactions, round announcements
lab/            the lab pages
tools/          sound fetching and conversion, audio and MIDI analysis
docs/feasibility/  what Phase 0 found (README.md is the summary), listening results
```
