# Kumobeat: Build Steps

The order of work. Product decisions are in [DESIGN_PLAN.md](DESIGN_PLAN.md) and structure is in
[ARCHITECTURE.md](ARCHITECTURE.md).

Every step ends with something that runs or can be heard. A step is done only when its check has passed on the desktop
test machine, in Firefox. Chromium is used only for something with a fundamental audio benefit, and only once it is
proven in Firefox. Status: ☐ not started, ◐ in progress, ☑ done.

## Where we are

17 November 2026: design plan, architecture and build steps written. Git repository created (local only, branch `main`).
Step 0.1 done. Step 0.2 automated measurements done: sample-accurate timing, a clean 10-minute soak, and the app now
uses a worker timer with a 250ms lookahead ([docs/feasibility/timing.md](docs/feasibility/timing.md)). Waiting on the
author's listening test and background-tab check to close 0.2. Step 0.5 done: composing is over a thousand times
faster than needed. Step 0.6 nearly done: MIDI export reads back cleanly in two independent readers. Step 0.3 built and measured: an all-synthesised house
loop that meets the loudness, peak, balance and spectrum targets ([docs/feasibility/sound.md](docs/feasibility/sound.md)).
First listening: "very bright" and "a little like telephone music". The top end is darker now, and a blind A/B
listening test (lab/listen.html) finds which of warmth, harmony, keys part, groove and brightness matters most.
First A/B (one pass each) pointed away from mix polish and towards the sounds themselves. Step 0.4 has begun: a
sampled grand piano (Salamander, CC-BY) is in, level-matched, with a sturdier A/B test (each comparison three times).
A recorded sound library followed (drum kit, hand percussion, upright piano, vibraphone, kalimba), auditionable at
lab/sounds.html. Listening test 2 settled the keys (recorded piano 3–0). A boom-bap proof loop was added, and a third test compares
synthesised and recorded drums in both styles and retries the groove in boom-bap. Step 0.8's build and drop is playable
at lab/drop.html. Test 3: synthesised percussion suits house (3–0); the boom-bap kit and the groove are undecided.
Build and drop works for the author after three rounds, and gave the project its timeline view. **Phase 0 is
done** apart from by-hand checks and tests with other listeners: see [docs/feasibility/README.md](docs/feasibility/README.md).
Phase 1 steps 1 (core), 2 (theory) and 5 (planner) are done; family recipes and players are written and tested but not
heard by the author: house grooves "didn't grab", the Euro house intro was dull, hip-hop bass clipped, and sounds felt
too uniform. Changes: short intros that open on the hook; a lighter hook in grooves and verses; the full hook within 40
seconds; bar-to-bar variation; per-hit variation of tone, length and level from the order map (measured dry); less
saturation in warm mixes (low-end crest back from 8.7 to 10.2 dB); mastering in a worker. Second listen: *"way way better… much more natural and flowing… a more organic feel… starting to sound like real
music and not telephone music"*; still hip-hop bass clipping and a "plinky" hook. Fixed by measurement (kick and bass
collided in the sub; the bass was 11 dB too loud relative to the rest) and by a softer, lower pluck with a hook-sound
choice. Then three more styles (Euro pop, Afro house, nu-disco) and a marimba, for the author to play with while the
toy is built. The long-play soak's engine was clean for the 8 minutes it ran; the harness starts very late in long
headless runs, still to explain. **The toy's first version is in: `npm run dev` and open http://localhost:5180/.**
The browser check drives it end to end (15 checks). First play: "a really good starting point"; transitions harsh, builds too samey, variation "absolutely key". Now:
DJ-style blends between pieces, a build vocabulary, crash cymbals, and timing looseness riding on Variation.
**Next: the author plays again; then demonstrations, hold to build, the hit-craft critic and the taste model.**

## Using and building it

| Command | Does |
|---|---|
| `npm install` | Install development tools (Vite, TypeScript, Vitest) |
| `npm run dev` | Serve the app at http://localhost:5180 with live reload; open it in Firefox |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript check |
| `npm run check:browser` | Browser check: starts a dev server on port 5181, runs `tests/browser/check.html` in headless Firefox and prints results |
| `npm run study:timing` | Timing study (step 0.2), about 3 minutes, saved to `docs/feasibility/timing-study.json` |
| `npm run soak:timing` | 10-minute timing soak, saved to `docs/feasibility/timing-soak.json` |
| `tools/fetch-piano.sh`, then `python3 -I tools/make-piano.py` | Download the piano samples and rebuild `public/sounds/piano/` |
| `python3 -I tools/fetch-sounds.py`, then `python3 -I tools/make-samples.py` | Download and rebuild the other recorded sets |
| `npm run check:all` | Every automated check in turn (about 4 minutes) |
| `npm run render:proof` | Render and master the sound proof (step 0.3); WAVs go to `docs/feasibility/audio/` (not committed) |
| `npm run build` | Static production build in `dist/` |
| `python3 -I tools/analyse-audio.py x.wav --png out.png` | Loudness, peak-to-loudness, spectrum, width and spectrogram of a WAV |

Lab pages (with `npm run dev` running): http://localhost:5180/lab/timing.html, http://localhost:5180/lab/sound.html,
http://localhost:5180/lab/sounds.html (the sound library), http://localhost:5180/lab/drop.html (build and drop),
http://localhost:5180/lab/sketch.html (composed pieces) and
http://localhost:5180/lab/listen.html (blind A/B test; results save to `docs/feasibility/listening/`).

The browser check follows BackgroundGenerator's pattern: real Firefox (the snap), a throwaway profile under
`~/snap/firefox/common`, sound muted, and the page posting its results to a small local listener
(`tests/browser/run-page.sh`). The runner starts its own dev server on port 5181 and refuses to run if something is
already there, because a leftover server once served stale files and failed a check that was really fine.

## Phase 0: proofs

Prove the risky parts before committing to the architecture. Results go into the tested-constraints table
(ARCHITECTURE section 2) and ear-test reports in `docs/`.

| # | Step | Check | Status |
|---|---|---|---|
| 0.1 | **Skeleton.** Vite and TypeScript, Vitest, a headless Firefox browser check, an app shell with an audio unlock button, tempo map, lookahead scheduler and click track | A click track plays in Firefox; unit tests and browser checks pass | ☑ |
| 0.2 | **Timing.** Lookahead scheduler on the audio clock; measure output latency and jitter; try a worklet scheduler | Jitter and latency numbers recorded; a 16th-note hat pattern sounds steady for 10 minutes | ◐ Measured and soaked; the author's listening test remains |
| 0.3 | **Sound proof.** Synthesised 909/808 kit, sub bass, keys (FM electric piano, synthesised for now), channel and bus chain with sidechain, master limiter and loudness meter | An 8-bar house loop rendered to WAV; judged by ear against Stromae tracks at equal loudness (−14 LUFS); LUFS and true peak measured | ☑ Mix chain meets targets; listening tests settled the sound per family ([sound.md](docs/feasibility/sound.md)) |
| 0.4 | **Sound sourcing.** Find candidate keys, pads and texture sounds; write the licence manifest | Every candidate sound has a recorded licence that allows redistribution in an app | ☑ Library in and credited; gaps: electric piano, real rooms, strings |
| 0.5 | **Composer speed.** A dummy five-player composer in a worker | Time per bar recorded; horizon of 2 bars never runs dry at 126 BPM | ☑ Under 1 ms per bar; never dry even at 1000× the work ([composer.md](docs/feasibility/composer.md)) |
| 0.6 | **MIDI export.** Type 1 file with tempo, key, markers, player tracks and CC lanes | Passes an automated parse check; opens correctly in a free Linux music program (Ardour or LMMS) | ◐ Two independent readers pass ([midi.md](docs/feasibility/midi.md)); opening in LMMS is by hand (it hangs without a screen) |
| 0.7 | **Ear test: the order map.** One house groove and one boom-bap groove, each as strict grid, white-noise jitter and order map | Blind A/B results from at least three listeners recorded in `docs/` | ◐ One listener, three tests: no consistent preference. Needs other listeners (and a white-noise comparison) |
| 0.8 | **Ear test: build and drop.** Hold-to-build and release-to-drop on the 0.3 loop | The drop always lands on a downbeat and feels satisfying to the user | ☑ After three rounds of feedback: "that works better" ([drop.md](docs/feasibility/drop.md)) |
| 0.9 | **Decide.** Fill the tested-constraints table; confirm or change the technology choices | ARCHITECTURE sections 2 and 3 updated; DECISIONS updated | ☐ |

If 0.3 fails, stop and fix sound quality before anything else. It is the project's biggest risk.

## Phase 1: the toy

Rewritten after Phase 0 ([docs/feasibility/README.md](docs/feasibility/README.md)). Three changes from the first plan:
the **timeline of energy blocks is the main view from the start** (the author is visual, and it was the single thing
that made build and drop make sense); **build and drop is already proven**, so it moves into the first milestone; and
**every control follows the four design rules** (intent not timing, show the future, demonstrate then narrate, build
don't cut). Much of the lab code (mixer, sampler, sessions, scheduler, build and drop, timeline) moves into `src/` with
tests rather than being rewritten.

### Milestone A: the engine plays real composed music

| # | Step | Check | Status |
|---|---|---|---|
| 1 | **Core.** Project model, curves, intent bus with layers (seeded RNG, noise, order field and tempo map already exist) | Unit tests: determinism, curve interpolation, layer resolution | ☑ `src/core/`: curves, intent bus (base, add, nudge, override, lead), project model with per-player seeds, re-roll and migration; 66 unit tests |
| 2 | **Theory v1.** Pitch, scales and modes, chords, voicing and voice-leading, rhythm grammars (four-on-the-floor, boom-bap), swing | Unit tests; voice-leading moves by small steps; chord tones on strong beats | ☑ `src/theory/`: modes ordered by brightness for the mood control, chords stacked in the scale with readable symbols, voice-leading that always picks the smoothest voicing (proved by test), syncopation measure, family grammars, four galant schemata with chromatic notes |
| 3 | **Families v1.** Euro house, deep house, boom-bap and lo-fi as recipes: tempo, swing, grammars, harmonic vocabulary (simple by default), form templates, and the sound palette each listening test settled (house: synthesised drums, grand piano, pluck hook; boom-bap: recorded kit, upright, vibraphone) | Each family renders a sketch in the lab that meets the mix checks (loudness, peak-to-loudness, spectrum, width) | ☑ Recipes for Euro house, deep house, boom-bap and lo-fi with 25 tests; every family's composed sketch meets the mix checks (−14 LUFS, peak-to-loudness 9–12 dB, spectral slope −3.9 to −4.7 dB per octave) |
| 4 | **Players.** Drums, bass, chords, hook and texture for each family, under the player contract; the hook always in a different colour from the chords | Contract tests; golden MIDI for three seeds per family | ☑ Five players in seven styles, with playing styles for bass, chords and percussion; heard and refined over four listening rounds |
| 5 | **Form and harmony planners.** Section templates; chord timelines from vocabulary, mood and tension | A sketch of four to six sections from one seed; determinism tests | ☑ `src/compose/plan.ts`: key, mode from mood, tempo, swing, progression (simple first), form and section intent ramps, from a family and a seed |
| 6 | **Real-time engine in the app.** The composer worker composing two bars ahead, the scheduler, the mixer and sampler moved from the lab into `src/` | One hour of play with no late sounds; changes reach the music on the next bar line | ◐ `src/engine/live.ts`: composes each bar just in time (under 1 ms a bar, so on the page rather than in a worker), plays through the app's sound session, changes on bar lines, new tempos hand over between runs on a bar line. Starts in about 1 s. The one-hour test is still owed (the harness starts late in long headless runs) |
| 7 | **Build and drop in the app.** Tap for a whole build, hold for control, drop on the next beat; moved from the lab | The step 0.8 checks, now as tests of the app | ◐ Builds from a per-style vocabulary (rolls on clap, snare, kick, hats or percussion; stab rolls; rising arpeggios; a breath), with a filter sweep and noise riser; drops crash, and sometimes burst open. Hold-to-build still to move in |

### Milestone B: the toy face

| # | Step | Check | Status |
|---|---|---|---|
| 8 | **The timeline.** The scrolling energy blocks as the main view: height for energy, colour for mood, sections labelled, the future painted in as soon as it's known | Screenshot checks for each state; blocks match what plays | ◐ The main view: blocks per beat with the piece's own energy, section names, and every pending change marked ahead |
| 9 | **Levers.** Energy and mood as large controls, each counted in, shown ahead on the timeline, demonstrated on first use | A change is heard on the next bar line and seen at once | ◐ Energy (or follow the piece), mood, variation and hook sound, each landing on the next bar line and marked ahead. Demonstrations still to add |
| 10 | **Player lanes.** Lock and re-roll per player, shown beside the timeline | Re-rolling one player changes only that player | ☐ |
| 11 | **Proposals and responses.** The computer proposes; keep, skip, again, that bit, more like this, something else, pick one; a library of kept sketches | Every response recorded with time and sketch; kept sketches reopen exactly | ◐ Another one, Keep (a library you can replay), Again!, That bit!, Build & drop; every response stored with its piece, section and bar |
| 12 | **Hit-craft critic.** Candidates scored (including contrast of colour); an exploration share | Critic scores agree with blind preferences more often than chance | ☐ |
| 13 | **Taste model v1.** Starts from what the listening tests found; learns from responses; visible and clearable | The fifth proposal is judged closer to taste than the first | ☐ |

### Milestone C: release

| # | Step | Check | Status |
|---|---|---|---|
| 14 | **Under the lid.** Read-only step grid per section | Grid matches what plays | ☐ |
| 15 | **Export.** WAV mix, stems, MIDI, at the loudness targets | Two independent MIDI readers; stems sum to the mix; loudness and true peak within target | ☐ |
| 16 | **Projects.** Save and open, autosave, undo and redo, version migration | A saved project renders identical audio after reload | ☐ |
| 17 | **Acceptance.** The author first; then sessions with people in their early twenties | DESIGN_PLAN section 7 acceptance criteria met | ☐ |

## Later phases (outline)

Detailed steps are written when each phase starts.

| Phase | First steps |
|---|---|
| **2. Dig and strip** | Source-record families; crate view; chopping as material; density ranking and strip/enrich; loose/tight; trap and garage families |
| **3. Conductor and landscape** | Bring in BackgroundGenerator's core as a shared module; landscape renderer from intent; 2D map and dial adapters; drawn emotion curves; landscape morphs as transitions |
| **4. The DJ** | Set model and planner; transition library; key and tempo bridging; generated bridges; endless mode |
| **5. Moving** | Mobile measurements (latency, sensors); cadence detection; follow and lead tempo modes; microphone level and spectrum; camera movement |
| **6. User leads** | Tap and pad input; beatbox and hum transcription; development of user material; editable grid; Web MIDI output |
| **7. Devices together** | Shared clock and intent over WebRTC; role assignment; taste negotiation; acoustic play-along |
| **8. Voice** | Vocal chop instrument; topline player; recorded vocals |

## Possible extensions

- Native desktop app (Tauri) and plugin (VST3/CLAP) from a Rust port of the composer and sound engine.
- Melodic similarity check against a database of known melodies.
- An AI audio model as an optional renderer.
- Music videos rendered from the landscape.
