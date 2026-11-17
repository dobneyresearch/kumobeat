# Kumobeat: where we are

Handover note, end of 18 November 2026. Read this first when picking the project back up. The plan is in
[DESIGN_PLAN.md](DESIGN_PLAN.md), the structure in [ARCHITECTURE.md](ARCHITECTURE.md), the step list in
[BUILD_STEPS.md](BUILD_STEPS.md) and settled choices in [DECISIONS.md](DECISIONS.md).

## In one paragraph

Kumobeat composes music live in seven styles and lets you steer it. Press Play and a piece starts in about a second;
energy, mood, variation and the hook sound change it from the next bar line; you can ask for another piece, a new
style, a build and drop, or the last four bars again, and keep what you like. In the author's words it has gone from
"telephone music" to "starting to sound like real music", and the variation (the random-sheet idea applied to sound)
is "absolutely key". This is the first version of the toy, Phase 1 of the plan.

## Starting it

```
cd ~/Claude/Music
npm run dev
```

Then open **http://localhost:5180/** in Firefox: the toy. (If the dev server was left running from before, stop it
and start it again so it picks up the latest files.)

**In the toy**, all changes land on the next bar line and are marked ahead on the timeline:

| Control | Key | What it does |
|---|---|---|
| Play / Stop | Space | Starts a piece in the chosen style |
| Style chips, Surprise me | | A new piece in that style, blended in over a bar |
| Another one | N | A new piece in the same style |
| ♥ Keep | K | Adds the piece to the Kept list below; click a kept piece to play it again |
| ↺ Again! | A | Replays the last four bars |
| ★ That bit! | T | Marks the moment (stored for the taste model) |
| Build & drop | B | A two-bar build from the style's own vocabulary, then the drop or chorus |
| Energy | | Follows the piece, or untick "follow the piece" to drive it |
| Mood | | Dark ↔ bright: recomposes the same piece in a darker or brighter mode |
| Variation | | Exact ↔ loose: how much each hit differs in tone, length, level and timing (default 0.7) |
| Hook sound | | The melody's instrument: the style's own, soft pluck, vibraphone, kalimba, marimba, grand piano |

**The lab pages**, for focused listening and checking (same server):

| Page | For |
|---|---|
| /lab/sketch.html | One whole composed piece per style and seed, rendered, with WAV and MIDI download |
| /lab/sounds.html | Every recorded sound, with pads and grooves |
| /lab/listen.html | Blind A/B listening tests |
| /lab/drop.html | The original build-and-drop experiment |
| /lab/sound.html, /lab/timing.html, /lab/composer.html | Phase 0 proofs |

## What exists

- **Seven styles:** Euro house, deep house, boom-bap, lo-fi hip-hop, Euro pop (Stromae-like dance chanson, with the
  Andalusian cadence), Afro house (a recorded percussion section on the son clave), nu-disco.
- **A composer:** a planner (key, mode from mood, tempo, progression, form) and five players (drums, bass, chords,
  hook, texture), built on a theory library (modes ordered by brightness, voice-leading proven smoothest, rhythm
  grammars, galant schemata). Hit craft built in: a taste of the hook in the first second, the full hook within 40
  seconds, chord tones on every strong beat of the hook, a hook colour apart from the chords.
- **Sound:** synthesised drums and synths plus recorded instruments (grand and upright piano, a drum kit, hand
  percussion, vibraphone, kalimba, marimba), all free licences and credited in `public/sounds/CREDITS.md`. A mixer,
  offline mastering to −14 LUFS, and analysis tools (`tools/analyse-audio.py`, `tools/squash.py`).
- **The order map in sound:** every hit and note drifts in tone, length, level and (lightly) timing, smoothly per
  player.
- **The live engine:** composes just in time, hands over between tempos on bar lines, blends pieces DJ-style.
- **Exports** (from the sketch lab): mastered WAV, and MIDI with named tracks, section markers and the intent curves.

## The author's taste so far

Natural, recorded sounds over synthetic ones (grand piano won 3–0); simple and direct (block chords, simple
progressions); a catchy start ("if it's dull you give up"); visual first (the timeline made build and drop make
sense); variation at 0.7 or more ("exact sounds like plastic cookie cutter stuff"); sensitive to low-end distortion on
headphones. Listens to Stromae and European music. Prefers choosing between two to describing sound.

## Design rules learned

1. **Intent, not timing:** every press snaps to a musical boundary; a tap gives a complete result.
2. **Show the future:** anything asked for is shown at once, at the bar where it will happen.
3. **Demonstrate, then narrate:** each control is shown working before it's handed over.
4. **Build, don't cut:** changes arrive in layers on musical boundaries.

## Checks

`npm run check:all` runs everything (about 10 minutes): 384 unit tests and the browser checks in headless Firefox,
including one that plays the toy end to end. All passing at the end of 18 November.

## Known gaps and open questions

| Gap | Note |
|---|---|
| Hold-to-build in the toy | Build & drop is tap-only in the toy; holding works in /lab/drop.html |
| Demonstrations | The "Hear an example" idea from the drop lab isn't in the toy yet |
| Hit-craft critic and taste model | Responses (play, skip, keep, again, that bit, build) are being stored in the browser, ready |
| Long play test | The engine was flawless for the 8 minutes measured; the headless harness starts very late in long runs, not yet explained |
| Sound library | No electric piano, real room reverbs or strings with a usable licence yet |
| By-hand checks | Timing lab by ear; a background tab; opening a MIDI export in LMMS |
| Other listeners | The groove, the boom-bap kit and the taste for simplicity want testing with the people in their early twenties |

## Suggested next steps

1. **Play** with the blends and the new builds; note what grates.
2. **Hold to build** in the toy, and a short demonstration of each control on first use.
3. **The taste model:** learn from what's kept and skipped, and lean the next proposals towards it.
4. **The hit-craft critic:** compose several candidates and play the strongest.
5. **Exports from the toy itself** (WAV and MIDI of what's playing or kept).
6. **A session with other listeners.**

## Where things are

```
src/core/       time, seeded randomness, noise, the order field, curves, the intent bus, the project model
src/theory/     pitch, scales and modes, chords, voicing, rhythm, schemata
src/families/   the seven style recipes
src/compose/    the planner and the players
src/engine/     scheduler, timers, build and drop, the live player
src/sound/      instruments, sampler, mixer, effects, mastering, the sound session
src/app/        routing from styles to sound, the kept library and responses
src/ui/         the timeline, styles
lab/            the lab pages
tools/          sound fetching and conversion, audio and MIDI analysis
docs/feasibility/  what Phase 0 found (README.md is the summary), listening results
```
