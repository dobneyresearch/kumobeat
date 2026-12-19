# Kumobeat: Architecture

How the application is structured. Users, phases and product behaviour are in [DESIGN_PLAN.md](DESIGN_PLAN.md). The order
of work is in [BUILD_STEPS.md](BUILD_STEPS.md). Settled choices are in [DECISIONS.md](DECISIONS.md).

Status: written 17 November 2026; Phase 0 results in section 2; updated 19 November 2026 for **the drive**: a map
and journey layer between the inputs and the intent bus (section 7a), transitions as manoeuvres (section 13a),
synth voices and a hook rider (section 14), and views as skins over one map (section 16). The source layout (section
4) now shows what exists.

## 1. Summary

A web application. Every piece of music is a **project**: a JSON-serialisable description of a set of tracks, each a
stack of sections and players, driven by an **intent bus** of curves. Everything that wants to influence the music
(levers, responses, the taste model, the hit-craft critic, later sensors, the DJ and other devices) writes to the intent
bus through an adapter. The music engine reads only the intent bus.

```
 INPUTS (adapters — more can be added at any time; since 19 Nov they mostly steer the journey)
 ┌──────────┬──────────┬──────────┬──────────┬──────────┬──────────┬──────────┐
 │ Levers,  │ Responses│ Taste    │ Hit-craft│ Gestures │ Sensors  │ DJ, other│
 │ maps     │          │ model    │ critic   │ [Ph 6]   │ [Ph 5]   │ devices  │
 └────┬─────┴────┬─────┴────┬─────┴────┬─────┴────┬─────┴────┬─────┴────┬─────┘
      └──────────┴──────────┴──────────┴────┬─────┴──────────┴──────────┘
                                            ▼
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │ MAP AND JOURNEY [19 Nov]  colour space · places · position, heading, route   │
 │                  drivers: autopilot, the user, taste, sensors · manoeuvres   │
 └───────────────────────────────────────┬──────────────────────────────────────┘
                                         ▼  (writes intent layers and transitions)
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │ INTENT BUS   stacked intent layers → resolved curves, at every timescale     │
 │              energy · mood · tension · order · density · tempo               │
 │              each with current, target and follow ↔ lead                     │
 └───────────────────────────────────────┬──────────────────────────────────────┘
                                         ▼
 PLANNERS      Set planner [Ph 4] → Form planner → Harmony planner → Ensemble
                                         ▼
 COMPOSER      Fundamentals library + players → note and control events
               (pure functions of project, seed and intent: deterministic)
                                         ▼
 REALISATION   Sound engine: instruments → channels → buses → master  ·  MIDI out
                                         ▼
 VIEWS         Timeline · colour map · road · step grid · landscape [Ph 3] — skins over one model
```

**Separation rule.** Players produce events and know nothing about sound. Instruments produce sound and know nothing
about music theory. Views read the model and never write events. Inputs only write intent, responses and locks.

**Determinism rule.** No composer code calls `Math.random`. Every player gets a seeded RNG from its path in the project
(`track/section/player`), so re-rolling one player changes nothing else. Live inputs are recorded as intent layers, so
a performance can be replayed exactly.

## 2. Tested constraints

To be filled in Phase 0, on the desktop test machine (Linux), in Firefox. Chromium is measured only where Firefox falls
short. Mobile is measured later as a secondary platform.

| Test | Result | Consequence |
|---|---|---|
| Offline render of a click track (step 0.1) | Clicks land within 0.1ms of their beats; Firefox, 17 Nov 2026 | The tempo map and offline route are sound |
| Output latency (`AudioContext.outputLatency`, `baseLatency`) | 19ms output; `baseLatency` reported as 0 (step 0.2) | Within a beat comfortably; show output latency only |
| Scheduling jitter with a lookahead scheduler | Sample-accurate (sd 0.006ms) when handed over in time; late only when the page stalls longer than the lookahead. Audio-thread clock worse (bursty, p99 32ms). See [docs/feasibility/timing.md](docs/feasibility/timing.md) | Worker timer, 250ms lookahead; no worklet scheduler; the page must never block for more than about 200ms |
| AudioWorklet custom voice: CPU per voice | | How many synthesised voices the mix can afford |
| Composer in a worker: time to compose one bar of five players | Under 1 ms (stand-in composer); at 1000× the work, 92 ms and never ran dry (step 0.5) | Horizon of 2 bars; no WASM needed |
| `OfflineAudioContext` render of 3 minutes with the full mix | 31.5 s of the full 9-part mix in 3.5 s (9× real time); 3 minutes ≈ 20 s (step 0.3) | Export is quick enough; show progress |
| Sample library: size and decode time | Grand piano, 100 Opus samples, 17 MB, decoded in 0.9 s in Firefox (step 0.4) | Opus works; load per instrument, in parallel |
| Loudness measurement (LUFS, true peak) | In TypeScript on rendered audio, matches ffmpeg to 0.1 LU; mastering 31.5 s takes 0.9 s (step 0.3) | Mastering is an offline pass after rendering; no worklet needed |
| Standard MIDI file with markers and CC lanes into a music program | Reads back cleanly in two independent readers; same-pitch overlaps from swing found and fixed in the encoder (step 0.6). LMMS hangs headless, so its check is by hand | Layout as section 15 |
| Web MIDI output on Linux in Firefox | | Live DAW link (Phase 6) |
| One hour of continuous play: glitches, memory | | Release readiness |

## 3. Delivery and technology

- **Language:** TypeScript throughout, as ES modules. Types matter more here than in BackgroundGenerator because the
  contracts (intent, events, players, instruments) are shared between many modules and threads.
- **Build:** Vite for development (with a local dev server) and for a static production build. Unlike
  BackgroundGenerator, this app is served, not opened from a file: AudioWorklet modules and sample files have to be
  fetched. The build can go on any static host, and later becomes an installable PWA for mobile.
- **No backend** in Phases 0–6. Devices together (Phase 7) needs signalling, which may need a small server.
- **Audio:** Web Audio. Native nodes (convolver, biquad, compressor, gain, delay) do the heavy DSP in the browser's own
  C++. AudioWorklets handle custom synthesis, saturation, tape effects and metering.
- **Rust and WebAssembly:** not used at the start. They are the planned route if Phase 0 shows the composer or custom
  DSP is too slow in JavaScript, and for a later native desktop app (Tauri) or plugin (VST3/CLAP). The contracts in
  this document are written so the composer and sound engine could move to Rust without changing them.
- **Browsers:** desktop Firefox on Linux is the development browser. Chromium is used only for a fundamental audio
  benefit, and only after the feature is proven in Firefox. Mobile browsers from Phase 5.
- **Third-party code:** pinned versions, bundled. Candidates: a MIDI file writer, a pitch tracker later (Phase 6).
- **Privacy:** no network requests in Phases 0–6 except loading the app and its sounds. Taste, library and projects
  stay in the browser and in files the user saves.

## 4. Source layout

As built (19 Nov), with planned modules marked. The first plan's `players/`, `planners/` and `propose/` became
`compose/` and `app/`; `inputs/` and `views/` are still folded into `ui/` and `main.ts`.

```
src/
  main.ts            the toy: wiring, the draw loop, the tabs, the tracks and Surprise me, the tweakers, responses,
                     the dial
  app/               routing from styles to sound, responses, the taste model, the rejection model (rejections.ts),
                     proposals; saved pieces (saved.ts, pieces.ts: IndexedDB, files); a style's balance and dials
                     learned (mix.ts); playing around, nothing learnt (learning.ts); the dial's search, first tracks, slow devices, a photo to a style and scene matching (scene.ts: named looks, rhythms, ninths)
  core/              rng, noise, the order field and the listener's hands on it (noisemap.ts: a picture's grain, re-roll, area size,
                     paint), curves, time (ticks, tempo map), the intent bus, the project model
  theory/            pitch, scales and modes, chords, voicing and voice-leading, rhythm grammars, schemata
  families/          the forty-five style recipes, by group (voices.ts: Voices and hands, no instruments) (verse.ts: the verse's and the hook's shares by the piece) (newer.ts: chanson, country, reggae, Britpop) (each with its own track length, `track`)
  compose/           the planner, the five players, grooves, forms, scenery, the arrangement (arrange.ts), the hook written
                     first and its chords found (hookfirst.ts), a second style taking the verses (guest.ts: interleaving, the ways it takes
                     over, a track's lead-out into the next), how alike two styles' beats are (beats.ts, a kept table), the song
                     as a story (story.ts: section dress, moments, weave, unison, personas, the sameness measure),
                     chords varied on repeats (harmony.ts), the tune's rhythms by style (feels.ts), a piece's notes kept
                     and thawed (frozen.ts), the hit-craft critic, the words sung (words.ts: Latin-like; english.ts: English,
                     behind a switch)
  journey/           [planned, step 20] the colour space, places, position and heading, drivers
  engine/            the live player (runs, segments, chapters, morphs and the lead-out, detours, a second style's own instruments), scheduler, timers, build and drop;
                     rendering ahead on phones and tablets (ahead.ts: the player schedules ahead, its sessions record, chunks
                     rendered offline with a run-in and played through its own bus);
                     manoeuvres [planned, step 21]
  sound/
    instruments/     synthesised drums and synths, the sampler, classic synth voices, guitars; the voice (voice.ts: the singer,
                     its moves, consonants and switches; sung.ts: the sung voice's worklet nodes, its vowels' resonances)
    fx/ mix/ master/ effects, channels and buses, offline mastering and loudness
    worklets/        AudioWorklet processors (sung.worklet.ts: the sung voice; the harmonic voice for learned tones)
    session.ts       instruments and mix for a style, playing notes by part; the hook rider [planned, step 18]
  export/            WAV, MIDI and ZIP, the recorder, a piece rendered off the clock (render.ts), stems that add up to
                     the mix (stems.ts), export.worker.ts
  ui/                the road (road.ts) and each style's country (looks.ts), the dashboard dials (dials.ts), the
                     noise map panel (noisemap.ts), the step grid (stepgrid.ts), the colour map, the timeline, reactions, rounds
lab/                 listening and checking pages
tools/               build and measuring scripts (publish-open.ts: the documents as pages in the build, linking to the source on GitHub)
public/sounds/       recorded sample sets, each with its manifest and licence; CREDITS.md
public/brand/        logo, icons and share card
tests/               unit (Vitest) and browser checks (headless Firefox)
tools/               sound fetching and building, audio and MIDI analysis, the logo
docs/feasibility/    Phase 0 results and listening reports
```

## 5. Time

- **Musical time** is measured in **ticks**, 960 per quarter note. All composition happens in ticks.
- **Positions** are `bar:beat:tick` for display and absolute ticks internally.
- The **tempo map** converts ticks to seconds. It allows tempo changes (needed for running and DJ bridges), so nothing
  outside the scheduler and exporters may assume a fixed tempo.
- Phase 1 is 4/4 only, but meter is stored per section from the start.
- **Timescales**, from longest: set, track, section, phrase (usually 4 or 8 bars), bar, beat. Intent curves, noise maps
  and planners all address these by name.

## 6. Data model

Abbreviated example:

```json
{
  "version": 1,
  "name": "Night bus",
  "seed": 20261117,
  "set": null,
  "tracks": [{
    "id": "t1",
    "family": "deep-house",
    "seed": 41,
    "key": { "tonic": "F", "mode": "dorian" },
    "tempo": [{ "tick": 0, "bpm": 122 }],
    "sections": [
      { "id": "intro", "bars": 8,  "meter": [4, 4], "template": "intro",  "seed": 1 },
      { "id": "groove", "bars": 16, "meter": [4, 4], "template": "groove", "seed": 2 },
      { "id": "lift",  "bars": 8,  "meter": [4, 4], "template": "build",  "seed": 3 },
      { "id": "drop",  "bars": 16, "meter": [4, 4], "template": "drop",   "seed": 4 }
    ],
    "players": [
      { "id": "drums", "type": "drums.house", "seed": 11, "locked": false, "params": { "swing": 0.56 } },
      { "id": "bass",  "type": "bass.sub",    "seed": 12, "locked": true,  "params": {} },
      { "id": "chords","type": "chords.stab", "seed": 13, "locked": false, "params": { "colour": "min9" } },
      { "id": "hook",  "type": "hook.riff",   "seed": 14, "locked": false, "params": {} },
      { "id": "tex",   "type": "texture.air", "seed": 15, "locked": false, "params": {} }
    ],
    "sound": { "palette": "deep-house-warm", "overrides": {} },
    "material": []
  }],
  "intent": {
    "layers": [
      { "id": "family", "source": "family", "blend": "base" },
      { "id": "user",   "source": "levers", "blend": "override", "keys": [ ] }
    ],
    "order": { "low": 0.55, "high": 1, "scales": { "beat": 1, "bar": 4, "phrase": 16 }, "seed": 7 }
  },
  "locks": { "material": ["t1/bass"] },
  "assets": {}
}
```

Rules:

- **Seeds** are per project, track, section and player. A player's RNG is derived from all four, so re-rolling a
  section or player leaves the rest unchanged.
- **Material** holds anything the user has made or kept: locked patterns, "that bit!" hooks, later chopped samples and
  gestures. Material is never regenerated.
- **Locked players** keep their events exactly. Unlocked players regenerate when their inputs change.
- **Versioning:** a `version` field and small migration functions from the first release.
- **Project state only.** Previews, caches, playback position and selection don't belong in project files.
- **Taste and the library** are stored separately from projects, as user data.

## 7. The intent bus

The single language between inputs and music.

### Dimensions

All values are 0 to 1.

| Dimension | Meaning | Main musical effects |
|---|---|---|
| **energy** | Calm ↔ intense | Density, drum activity, register, brightness, level |
| **mood** | Dark ↔ bright | Mode, chord colour, borrowed chords, sound palette tint |
| **tension** | Settled ↔ unresolved | Unresolved harmony, risers, withheld beats, filter closing |
| **order** | Free ↔ strict | Range and centre of the order map (section 9) |
| **density** | Essential ↔ elaborate | How much each player plays; strip / enrich |
| **tempo** | Relative tempo push | Small tempo changes; absolute tempo is in the tempo map |

New dimensions can be added. Players declare which they respond to.

### Layers

Intent is a stack of **intent layers**, resolved top to bottom, as BackgroundGenerator resolves image layers:

| Layer source | Blend | Example |
|---|---|---|
| Family defaults | base | Deep house: energy 0.5, mood 0.4 |
| Section template | add | A build section raises tension across its length |
| DJ set planner [Ph 4] | add | The set's arc lifts energy over an hour |
| Taste model | nudge | Darker mood by 0.1 |
| Sensors [Ph 5] | follow | Tempo follows cadence |
| Levers and maps | override | The user holds energy at 0.9 |

Each layer is a set of **curves**: keyframes with interpolation (step, linear, smooth), addressed at a timescale.
Live input is recorded as keyframes, so a performance replays exactly.

### Current, target, follow and lead

Each dimension can carry a **target** as well as a value, with a **rate** and a **mode**:

- **follow:** move quickly to match the input (a runner's cadence, a lever).
- **lead:** move slowly from the current state towards the target (raise a runner's pace by a few beats per minute per
  minute; lift a room's energy over a set).

This one mechanism serves levers, sensors, the DJ and devices together.

### Reading

Planners and players call `intent.at(tick, dimension, timescale)` and `intent.over(range, dimension)` (for "is tension
rising across this phrase?"). Resolution is cached per bar.

## 7a. The map and the journey (added 19 Nov 2026)

What the user and the autopilot steer. Design in DESIGN_PLAN section 5a; steps 20–27.

- **The colour space** extends the intent dimensions: mood, energy, density and tempo already exist; **richness**
  (stripped ↔ rich), **feel** (straight ↔ broken ↔ half time), **warmth** and **space** are added. All 0–1.
- **Places** are named points (or small regions) in the space; **styles** are regions with their own ranges, so a
  style's lake differs from another's.
- **The journey** holds the music's position, its heading (where it is going) and a route (places ahead, with the
  manoeuvre for each leg). It writes intent layers: a `lead` layer per dimension that moves the value towards the
  heading at the manoeuvre's rate. Everything downstream still reads only the intent bus.
- **Drivers** write the heading: the autopilot (the composer's own journey, today's chapters and scenery), the user
  (scenery buttons, the colour map, the road), the taste model, the dial as a search (remember where the dial rose,
  move away from where it fell), and later sensors. The user's hand always overrides the autopilot, which takes over
  again when let go.
- **Continuous reading.** Players read the continuous dimensions rather than scene flags: density and richness choose
  how much and how rich; feel moves hits between patterns with a probability that rises as the position moves, so a
  pattern changes hit by hit rather than at a bar line. What can't be continuous (the chords, the key, the style, an
  instrument) changes through a manoeuvre.
- **Determinism** holds: the journey is recorded as intent keyframes, so a drive replays exactly.

## 8. Planners

Planners turn intent into structure, from the top down.

- **Set planner** [Ph 4]: chooses tracks, order, keys, tempos and transitions for a set, and writes the set's arc into
  the intent bus.
- **Form planner:** chooses section templates, lengths and transition types from the family's form templates and the
  energy and tension curves.
- **Harmony planner:** builds the chord timeline per section from the family's vocabulary, schemata and the mood and
  tension curves. Output: chords as degree, quality and extensions, with bass note and duration. Voicings are chosen
  later by the chords player using the voice-leading module.
- **Ensemble planner:** decides which players play in which sections, and their roles (lead, support, silent), so the
  hook always has space.

Planners are pure functions of project, seed and intent, like players.

## 9. The order map and noise

Ported from BackgroundGenerator's `core/order.js` and `core/noise.js`, extended for time.

- The order field is sampled at `(tick, playerIndex)`. It returns a value in `[low, high]` with smooth fBm noise and the
  same smoothstep shaping as BackgroundGenerator.
- It is read at several **scales**: beat (microtiming, velocity), bar (ghost notes, note choice), phrase and section
  (variation of repeats). Each scale has its own noise octave and seed.
- Because neighbouring values are correlated, deviations drift as human timing does, rather than jittering. Phase 0
  tests this by ear against white noise and a strict grid.
- Players declare `usesOrder` and which elements it affects. Unit tests prove the declaration is true, and that
  order 1 everywhere produces the strict rule.
- **Density** uses the same machinery to decide what survives stripping back, ranking events by importance (downbeats,
  guide tones, the hook) so the essence remains.

## 10. Fundamentals library (`theory/`)

Pure, tested functions. No sound and no randomness of their own (they take an RNG when they choose).

| Module | Contents |
|---|---|
| `pitch` | Note names, MIDI numbers, intervals, enharmonics |
| `scales` | Major, minor, modes, pentatonics, blues; brightness ordering for the mood dimension |
| `chords` | Qualities and extensions, chord-scale relations, guide tones |
| `voicing` | Voicings per instrument range; voice-leading by smallest movement; drop voicings; rootless jazz voicings |
| `rhythm` | Grids, swing, groove templates, syncopation measures, ghost-note rules, fills |
| `schemata` | Galant schemata as degree pairs (bass and melody) with lengths and variants |
| `form` | Section templates, phrase structures, build and drop shapes |
| `melody` | Motif, contour, development operations (repeat, sequence, invert, augment, vary ending), melodic math checks |
| `tension` | A harmonic tension measure for choosing chords against a tension curve (tonal pitch space inspired) |

## 11. Players

The player contract, like BackgroundGenerator's layer contract. The UI builds controls from the schema, so no control
exists without an implementation.

```ts
export default {
  type: 'drums.house',
  role: 'drums',
  label: 'House drums',
  families: ['deep-house', 'euro-house'],
  params: {
    swing:  { kind: 'ratio', min: 0.5, max: 0.66, default: 0.54 },
    ghosts: { kind: 'amount', min: 0, max: 1, default: 0.3 },
  },
  responds: ['energy', 'tension', 'order', 'density'],
  usesOrder: ['timing', 'velocity', 'ghosts', 'fills'],

  // Section-level decisions: pattern skeletons, motifs. Pure function of ctx.
  plan(ctx: PlanContext): PartPlan,

  // Events for a window of bars. Pure function of ctx, plan and window.
  play(ctx: PlayContext, plan: PartPlan, window: BarRange): PartEvents,
};
```

- **Context** gives the player: its seeded RNG, the intent reader, the order field, the tempo map, the chord timeline,
  the section and its template, the family recipe, and **what other players have planned** (so bass can lock to the
  kick and the hook can answer the chords).
- **Events** are notes (tick, duration, pitch, velocity, articulation) and controls (tick, target, value), with
  timing deviations kept separately from grid positions so MIDI can be exported either way.
- **Order of play** within a bar is fixed by role: drums, bass, chords, hook, texture. Later players listen to
  earlier ones.

## 12. Proposals, critic and taste (`propose/`)

- **Candidates.** A proposal is chosen from N candidates (default 8) generated with different seeds from the family's
  ranges, nudged by taste.
- **Hit-craft critic.** Scores each candidate on symbolic events: hook onset time, hook repetition and variation,
  section contrast, lift into the hook, syncopation within the family's range, melodic math, kick–bass clashes,
  and a predictability measure (a simple n-gram model of the family's patterns) to place surprise after predictability.
  Scores are weighted per family.
- **Selection.** Usually the best candidate. A share of proposals, set by the exploration budget, is picked from
  further away to test the user's taste.
- **Taste model.** Each proposal has a feature vector (family, tempo, swing, chord colour, density, mood, sound palette
  choices, hook type). Responses update per-feature preferences with a simple Bayesian or logistic model. It also
  records where "that bit!" taps land and what was playing. Stored locally. Readable as a short summary.
- **Response events** (keep, skip, again, that bit, tap-along, pick) are stored with the tick and the sketch's hash,
  so the model can be retrained when it changes.

## 13. The real-time engine (`engine/`)

**Generate ahead, commit late.**

- The **composer** runs in a Web Worker. It keeps a **horizon** of composed bars ahead of the playhead (default 2
  bars; set from Phase 0 measurements).
- Bars become **committed** shortly before they play (default half a bar). Committed events don't change.
- When intent changes, uncommitted bars are recomposed. Three speeds of change:

| Change | Takes effect | Examples |
|---|---|---|
| **Sound** | Immediately, through audio parameters | Filter, level, send, saturation from energy and build |
| **Notes** | Next uncommitted bar | Density, mood, chord colour, re-roll |
| **Structure** | Next phrase boundary | Section change, drop, track switch |

- **Build / drop.** Holding build starts audio-level effects at once (riser, filter) and switches the arrangement from
  the first 16th not yet handed over. Releasing places the drop on the next bar line not yet handed over, with a
  half-beat of silence before it (step 0.8, `src/engine/build-drop.ts`); a phrase-start option can follow per family.
- **Scheduler.** The main thread receives committed events and schedules them on the audio clock with a 250ms
  lookahead, woken by a timer in a Web Worker (step 0.2). An AudioWorklet scheduler was measured and rejected: in
  Firefox its ticks arrive in bursts. Every playing run goes through its own output gain, so stopping, tempo changes and
  structural changes can silence sounds that were already handed over.
- **Main-thread budget.** Timing fails only if the page is busy for longer than the lookahead, so no task on the page
  may take more than about 200ms. The composer runs in a worker, and heavy UI work is split up.
- **Offline rendering** uses the same composer and sound engine with an `OfflineAudioContext`, so exports match what
  was heard.

## 13a. Manoeuvres (added 19 Nov 2026)

Transitions as a library, used by every change that can't be continuous: a new piece, a new style, a place with
other chords or another key, a new instrument. Each manoeuvre is data: a length in bars; a tempo curve (glide,
ritardando to a stop, hold); per part, an entry and exit bar, a level curve and a filter curve; a harmony bridge
(shared chord, common tone, the new key's dominant, or none for a turn); and for patterns, a cross-fade curve that
the players read as the probability of playing each hit from the new pattern.

| Manoeuvre | Length | Tempo | Parts | Harmony |
|---|---|---|---|---|
| Change lanes | 4–8 bars | Glide | One at a time: drums, bass, chords, hook | Shared chord |
| Slip road | 16+ bars | Slow glide | New parts fade up under the old | Shared chord or common tone |
| Tunnel | 2–4 bars, then out | Hold | All low-passed and narrowed, then open | None needed: the burst resets |
| Turn | 2–4 bars, then a start | Ritardando, a breath | All ring out | None: a fresh start |
| Fade-out | 8–16 bars | Hold | All fade | None |

Today's eight-bar morph between pieces (section 13) becomes "change lanes"; the scenery detours become legs of a
journey. The listening mode (drive, set, album) picks the manoeuvres.

As built (`Manoeuvre` in `engine/live.ts`): lane, tunnel, turn and fade. The drive blends each track into the next
(lane), the DJ set too (a tunnel into another style), the album turns or fades. In every mode a track ends by itself after
its style's length (about 150 s; house and furniture music longer; never past 400 s) unless the listener stays; one
change is prepared at a time (`main.ts`), so a change on its way is never doubled.

## 14. Sound engine (`sound/`)

### Instruments

The instrument contract (step 0.3): `play({ time, pitch, velocity, duration })` and a declared `output`. Notes carry
their duration because the composer always knows it. Live playing (Phase 6) will add `noteOn` and `noteOff`, and
articulations and controls follow when players need them. Instruments know nothing about theory.

| Instrument | Approach | Used by |
|---|---|---|
| **Drum synth** | Synthesised 808 and 909-style kick, snare, clap, hats, toms | House, boom-bap |
| **Drum sampler** | Multi-velocity one-shot kits | All |
| **Bass synth** | Sub, 808 with glide, house bass (filtered saw and square) | All |
| **Keys** | Sampled piano, electric piano and organ, multi-velocity | Chords, hook |
| **Pads and strings** | Sampled and synthesised | Chords, texture |
| **Plucks and leads** | Synthesised | Hook |
| **Texture** | Noise, risers, vinyl and tape beds, one-shots | Texture |

Synthesised drums and bass are preferred where they sound as good, because they avoid licensing limits and download
size.

**Classic synth voices (step 24, built 19 Nov):** `sound/instruments/classic.ts` has the analog lead, soft square,
synth brass, string ensemble (pad), acid line (bass), soft FM bells and a talk box (the lead through a mouth). The order
map drives each voice's oscillator drift, filter and envelope per note. A session shares one `Colour` (bright, energy,
warmth) with its synths, set each bar from the intent (`Session.setColour`), so filters open with the mood, resonance
and bite grow with the energy, and warmth softens the top: a voice changes continuously along the journey.

**The wordless voice (step 24, built 19 Nov):** `sound/instruments/voice.ts`. A throat (a periodic buzz, softer or
fuller by touch) and breath noise through a mouth: three formant resonators in cascade (Klatt-style low-pass
resonators), set to the vowel and moving there from a consonant for "la" and "doo". The first formant follows a high
note up (formant tuning), and each note is levelled by the mouth's response at its harmonics, so no note jumps out.
`Voice` sings the tune; `Choir` (four detuned singers, one vowel chosen by the colour) is a pad.

**The voice from VocalSet (16 Dec; LEADS 17-18):** `voiceSource.human` (off by default since the author heard it; `?voice=new` on) gives the voice a person's breath,
bloom, jitter and shimmer and two more resonances, and sings its vowels with resonances and a buzz fitted to VocalSet's 20 singers
(`voice-learned.ts`, written by `tools/learn-voice.py` then `tools/fit-voice.py`; women's and men's tables by the body's size). The lead,
the pair, the backing singers, the choir in parts and the choir pad all sing it. **The learned voice** (`voice-net.ts`, `LearnedVoice`):
Lead sound: Learned with a singer plays two small networks (`public/models/voice-f-net.json`, `voice-m-net.json`;
`tools/train-voice-net.py`) on the harmonic worklet, whose six control inputs (c0-c5) carry the vowel's weights and the singer's loudness;
the consonants are `consonantNoise`, the rasp a parallel path on pushed notes. Loaded by `prepareVoiceNets` (`modelled.ts`) through
`modelsFor` in `live.ts` (`?learned=1` in `lab/sketch.html`).

**The sung voice (17-18 Dec; LEADS 22), the default since 18 Dec:** `sound/worklets/sung.worklet.ts`, the processor `sung-voice`.
The vocal folds' pulse made a cycle at a time (Klatt's KLGLOTT88: a smooth rise and a sharper fall, its open share by the effort, `sung-shape.ts`), with breath and a little
unevenness (jitter, shimmer, `wander`, `rough`), through six resonances in cascade (Klatt resonators; a nose's pole and zero for "m", "n"),
`f1`-`f6` and their widths `b1`-`b6` moved as a-rate parameters. Louder means a sharper closing, so brighter. `sung.ts` gives each vowel's
resonances (`SUNG_SHAPES`: women's, scaled by the singer's size; English's own vowels and glides among them) and `moveMouth` schedules the
mouth from a consonant's place or the last vowel to this one, then toward a moving vowel's second part (`toward`) or a closing stop.
`voice.ts` `Voice.play` decides the note (vowel, consonant, stop, onset, air, rasp) and drives the node; the consonants' noise is still
made beside it (`consonantNoise`). **Slots:** a singer keeps a few nodes (`Voice.slots`) and gives a note the first free one: a node is
switched to a new note by its `on` parameter (with `seedHi`/`seedLo`, so the unevenness is the same each render) and starts it fresh; a
node goes idle (cheap) between notes and ends itself after 30 s unused. Rasped notes have their own slots, through a fixed shaper. Firefox's
cost is per node rather than per sample, so this took a Britpop rendered offline from 68 to 49 s. Its switches are `voiceTone` (each
documented where it is declared); `?voice=old` plays the voice below.

**The words (`compose/words.ts`, `compose/english.ts`):** a phrase's notes (their places in the bar and lengths) get a syllable each:
`lyricFor(seed, phrase, notes, rhyme)`, the chorus's line the same every time and each verse its own. Latin-like by default (a word bank
from lorem ipsum and old Latin; Latin's stress rule; rhyme by last vowel). With `lyricTone.english` on, `englishLine` draws lines from
word patterns over a bank of about 130 common words (each with its sounds, stressed syllable and part of speech), keeps those with a
syllable a note, takes the one whose stresses best fit the strong beats, and ends paired lines on one rhyme family. A `Syllable` carries
`vowel` (the nearest of the six, for every instrument), `shade` and `glide` (English's own vowel and where it moves, for the sung voice),
`consonant` (including English's "rr" and "y"), `lead` ("s" before a consonant), `stop`; `inflections()` in `players.ts` copies them
onto the note's `Inflection`.

**Devices with the voice (18 Dec):** the voice first (`compose.ts`, `VOICE_FIRST`: the intro's phrase sung alone as a silence of kind
`'acappella'`, the band after) and a spoken first verse (`story.ts`, `spokenBar`, `sketch.speaks`: short falling syllables over the drums
and bass), each by its share (`shareAt`).

**The singer's phrasing (`core/inflection.ts`):** the composer marks each tune note with how it is sung (scoop, slide
from the last note, a vibrato that waits then grows, swell, fall, and a syllable), in `players.ts` `inflections()`:
plain the first time the tune is heard, freer later and with richness. `sing()` carries it out on any detune parameter,
so the synth voices, the voice and the recorded winds and bowed strings (`SamplerOptions.sings`, with a vibrato width
per instrument) all phrase alike; struck and plucked instruments ignore it.

**Consonants, scat and tonguing (19–20 Nov):** an `Inflection` also carries a `consonant` (d t k g b p l n w sh h), a
`stop` (t p k m) and `ghost`. `players.ts` chooses a section's manner (`mannerOf`: held, syllables, scat; always
syllables in the sharp-beat styles, `rhythmic()`), re-rhythms the tune for scat (`chopped`) and adds ghost notes
(`ghosts`). The voice sounds the consonants as filtered noise bursts a few ms ahead of the beat (`consonantNoise`) and
moves its mouth from each consonant's locus; `tongue()` lends them to winds, reeds, brass, bows and synths (accent,
noise, a crisp stop); `brassy()` makes horns tongue every note; `plunger()` is brass's "wah"; `bite()` its edge.

**The electric strings (16 Dec; LEADS 19):** the electric tones' strings (`learnedStringBuffer`, no body) take each harmonic's decay,
level and pick from NSynth's 47 electric guitars (`guitar-electric.ts`, `tools/learn-electric.py`); the pick a short layer, left off a
hammer-on. `electricSource.learned` (`?guitar=old` off).

**The guitar (19 Nov):** `sound/instruments/guitar.ts`. Karplus–Strong strings computed per note (tuned with an
all-pass, losses by pitch) and cached as buffers, through a pickup into a shared amp (`Amp`: acoustic, clean,
jangle (a twelve-string), crunch, drive, bass), with a compressor, mids and cab; the colour's grit drives it harder
at the same loudness. `Note.stroke` (down or up, the string's place in the sweep, dead or palm-muted) comes from the
strumming player (`STRUMS`, `strummed` in `players.ts`, shapes from `theory/guitar.ts`); `strumDelay` spreads the
strings in time in the live player.

**Crooning, silence, words, triple time (20 Nov):** a family's `phrasing` may be 'crooner' (held, behind the beat),
`rhythms: 'open'` picks tune rhythms with room (`OPEN_RHYTHMS`), `melody: 'plaintive'` shapes the motif's cry and sigh
(`cry`, `cryScore` in `players.ts`), `respond` makes the arrangement answer every call. `compose/silence.ts` plans
stop-time, pauses, a cappella and false endings by bar (`sketch.silences`) and applies them last in `compose`.
`compose/words.ts` gives each piece's chorus a Latin-like lyric, threaded from `hook()` (each note's place in the
phrase) through `phrased` into `inflections` (`Inflection.text`). `compose/triple.ts` composes three-four and six-eight
(`family.meter`): bars of twelve steps in the usual bar length, the scheduler's tempo scaled (`sketch.bpm`), the style's
own tempo kept as `sketch.meter.beatBpm`. A section with `harmony: 'verse'` plays the family's `verseProgressions`
(`sketch.verse`), the tune refitted (`refit`).

**The arrangement (19–20 Nov):** `compose/arrange.ts` adds notes with two new roles, `backing` (harmonies, stacked in
some styles; a counter-melody; oohs; echoes) and `accents` (punches, answering fills; metal's twin-guitar harmony).
They play on two new session parts: `backing` (the `Backing` instrument: two voices left and right) and `accents`
(each style's `palette.accent`: horns, strings, synth brass, guitar, vibes, piano, harp). `clearArrangement` in
`compose.ts` drops any that rub with the tune, bass, chords or pad.

### Mix

**Air and earth (19 Nov):** `Mixer.setElements(space, grit, time)`, set each bar from the intent's `space` and `grit`
(via `Session.setColour`). Space below 0.5 dries the reverb and narrows the music bus (mid/side); above, a 7 s hall
opens, the echoes grow, the image widens and a high shelf adds sheen. Grit blends in a parallel fuzz on the music bus
(driving only above 220 Hz, through a cab) and a crunch on the drums (above 180 Hz), the clean path stepping back a
little, at about the same loudness (`check:elements`).

```
 instrument → channel (EQ, compressor, saturation, sends) ─┐
                                                          ├→ drum bus ─┐
                                                          ├→ music bus ┼→ master
              returns: reverb, delay ─────────────────────┘            │
 kick ─────────────── sidechain key ──→ bass, chords, pads             │
 master: EQ → glue compressor → saturation → limiter → loudness meter ─┘
```

- **Mastering is a separate offline pass** (`sound/master/`): the real-time chain shapes the sound, and exports are then
  brought to the loudness target with a lookahead true-peak limiter. Real-time playback has a simple safety limiter.
- **Ducking** is written as precomputed gain curves at each kick rather than a compressor keyed from the kick: exact,
  deterministic and cheap.
- **Mix checks** (step 0.3): loudness and true peak are easy to meet with a bad mix, so renders are also checked for
  balance between parts, peak-to-loudness ratio (8–12 dB), octave-band spectrum against typical dance spectra, and
  stereo width with a mono low end.
- **Mix rules per family** set channel EQ slots, sidechain depth, bus compression and target loudness, as palette rules
  guarantee contrast in BackgroundGenerator.
- **"Found" chain** (tape wow and flutter, saturation, vinyl, band limiting, room) can be applied per channel or bus.
  It is the musical version of BackgroundGenerator's Surface layer.
- **Energy and tension** drive filters, sends and levels directly, so changes are heard at once.
- **The hook rider (step 18):** fixed channel levels can't keep the tune balanced across fourteen instruments, their
  registers, styles and scenes. A slow loudness follower on the hook channel and the rest of the music bus rides the
  hook's fader to keep it a set amount above the band, as a mix engineer rides a vocal. Offline renders use the same
  rider, so exports match.

### Sound library

- Sample sets live in `public/sounds/<set>/` with a `manifest.json` (pitch and velocity per file, author, licence) and
  are credited in `public/sounds/CREDITS.md`. They are decoded once at 48 kHz and shared by live playback and offline
  renders. The `Sampler` instrument plays them (nearest velocity layer, nearest pitch, damper release).
- Kits (`kind: "kit"`) play exact General MIDI drum numbers (extra voices are named in the manifest) and never retune.
  Every set rotates through recorded takes ("round-robin"); `chokes` let one voice silence another (closed hi-hat
  over open). A hit is never louder than its hardest recording.
- Samples are encoded as Opus. Firefox decodes it natively; mobile Safari support must be checked in Phase 5.
- A manifest lists every sample with its source, licence and attribution.
- Only sounds whose licence allows redistribution inside an application are included. The licence audit is a Phase 0
  step.
- Samples are compressed for delivery and decoded on load. The library loads per family, so the first proposal can
  play before everything has arrived.

## 15. Export (`export/`)

- **WAV mix:** offline render, mastered to the target loudness and true peak.
- **Stems:** one offline render per player bus, post-effects, aligned from bar 1, plus the master. (As built, 25 Nov: the four groups
  through clean desks in the same render as the mix, following its gain, and a glue stem of what the buses add, so the
  five sum to the master.)
- **MIDI:** Standard MIDI File, type 1.
  - Track 0: tempo map, time signature, key signature, section markers (meta event `0x06`).
  - One track per player, named, with a program hint.
  - An **Intent** track with the intent curves as controllers: energy CC 20, mood CC 21, tension CC 22, order CC 23,
    density CC 24 (undefined controller numbers, so they don't trigger anything by default and can be mapped in the
    DAW).
  - "As played" includes timing deviations; "on the grid" removes them.
- **Project:** JSON, as section 6. (As built, 25 Nov: a saved piece, its recipe and its notes; section 6's multi-track project is the plan's.)

## 16. Views

- **Mood blocks:** each block's colour, height and texture are computed from the resolved intent and the events in its
  section, so the look is a true summary. Drawn on canvas, with a renderer kept compatible with BackgroundGenerator's
  core so the landscape can share it.
- **Player lanes:** lock and re-roll per player, with a small activity display.
- **Step grid:** per block, read-only in Phase 1.
- **Views are skins** over one map and journey (since 19 Nov): the timeline, the colour map (step 25) and the road
  (step 26) all read the same position, heading and route and write only to the journey's drivers. The road is drawn
  on a 2D canvas in pseudo-3D, as arcade racers did, so it needs no 3D library: road posts placed on beat ticks,
  scenery sprites at the route's places, signposts from the route.
- **As built (20 Nov):** the road (`ui/road.ts`) is the stage's default view: the next ten bars ahead, posts on the
  beat, each scene's verges and horizon, each style's country on the motorway (`ui/looks.ts`), signs from the plan
  (sections, rounds, exits, the next piece, what was asked for), weather from mood, warmth, space and grit, a crest for
  a build. It takes a plain `RoadState` (bars with scene, look, phase and the colour space), so `lab/road.html` draws
  it from made-up moments. Around it, the drive centre: the styles as turnings, the love-it/change-it slider, and
  under Advanced the dashboard dials (`ui/dials.ts`) and the noise map panel (`ui/noisemap.ts`).
- **Landscape** [Ph 3]: BackgroundGenerator's `core/` (rng, noise, field, colour, palette) brought in as a shared
  module, drawing terrain from intent curves and section structure, and turning painting and movement back into intent.

## 17. Extension points for later phases

| Phase | Extension |
|---|---|
| 2 Dig and strip | Source-record generator (a family with "found" sound rules); chop material type; density ranking already in section 9 |
| 3 Conductor and landscape | New input adapters writing intent; landscape view; shared BackgroundGenerator core |
| 4 DJ | `set` in the project; set planner over an hour; generated bridges between distant keys and tempos (the transition library came forward: section 13a) |
| 5 Moving | Sensor adapters: DeviceMotion (cadence), microphone (level, spectrum, onsets), camera (movement); follow and lead modes |
| 6 User leads | Gesture adapters (tap, beatbox, hum) producing material; editable step grid; Web MIDI output |
| 7 Devices together | A session with a shared clock and intent bus over WebRTC; players assigned per device; acoustic mode using beat and key tracking from the microphone |
| 8 Voice | Formant voice instrument (wordless singing; section 14); vocal chops from it; vocoder lead; singing synthesis with words; topline player; recorded audio material |
| Native | Composer and sound engine ported to Rust behind the same contracts, for Tauri or a plugin |

## 18. Testing

- **Unit tests** (Vitest) for core, theory, planners, players and the critic.
- **Contract tests:** every player's declared `responds` and `usesOrder` are proved true; order 1 everywhere gives the
  strict rule.
- **Determinism tests:** the same project gives byte-identical events; re-rolling one player leaves others unchanged.
- **Golden files:** reference MIDI for fixed seeds, so changes to composition are deliberate.
- **Browser checks** in headless Firefox (`tests/browser/`, as in BackgroundGenerator): the real app driven in an
  iframe, and offline renders checked for timing, clipping, loudness and silent stems.
- **Performance tests:** composition time per bar; horizon never runs dry in a one-hour run.
- **Ear lab** (`lab/`): blind A/B pages for comparing versions, with results saved to `docs/`. Musical decisions are made
  here, not by reading code.

## 19. Technical risks

| Risk | Phase | Response |
|---|---|---|
| Browser audio jitter or latency | 0 | Measure; worklet scheduler; larger horizon |
| Composer too slow in JavaScript | 0 | Measure; simplify; Rust and WebAssembly |
| Sample library size | 0 | Synthesise drums and bass; load per family; compression |
| Licensing | 0 | Manifest and audit before any sound is added |
| Mix quality in the browser | 0 | Sound proof against reference tracks before Phase 1 |
| Mobile audio and sensor limits | 5 | Measure on real phones before committing to features |
| Clock sync between devices | 7 | Prototype early in that phase; acoustic mode as a fallback |
