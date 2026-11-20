# Kumobeat: Build Steps

The order of work. Product decisions are in [DESIGN_PLAN.md](DESIGN_PLAN.md) and structure is in
[ARCHITECTURE.md](ARCHITECTURE.md).

Every step ends with something that runs or can be heard. A step is done only when its check has passed on the desktop
test machine, in Firefox. Chromium is used only for something with a fundamental audio benefit, and only once it is
proven in Firefox. Status: ☐ not started, ◐ in progress, ☑ done.

## Where we are

**See [STATUS.md](STATUS.md)** for the current state, how to start the toy, known gaps and suggested next steps. The ideas and directions being developed are in [DIRECTIONS.md](DIRECTIONS.md).

In short (20 November 2026): twenty-nine styles in seven groups, in four-four, three-four and six-eight, each with its own groove; the tune sung (scoops, slides, vibrato, consonants, scat) and borrowed by the winds, horns, strings and synths; an arrangement around it (backing singers, counter-melodies, accents); synthesised guitars; the colour space with air and earth; scenery; proposals, a critic and a taste model. The music side is complete for now; next, recording what you just heard, the noise map under the lid, the road view and the photo to a style (steps 26, 34, 41, 42). Phase 0 is done apart from by-hand checks and tests with other listeners
([docs/feasibility/README.md](docs/feasibility/README.md)). Phase 1 has the core, theory, fifteen style recipes, the
planner and players, the live engine and the toy at http://localhost:5180/. Four rounds of the
author's listening shaped it, from "telephone music" to "starting to sound like real music". The history is in the git
log and in [docs/feasibility/sound.md](docs/feasibility/sound.md) and [docs/feasibility/drop.md](docs/feasibility/drop.md).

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
| `npm run check:all` | Every automated check in turn (about 12 minutes) |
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

Updated 19 Nov: milestone C, the drive, was added before release (see below).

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
| 7 | **Build and drop in the app.** Tap for a whole build, hold for control, drop on the next beat; moved from the lab | The step 0.8 checks, now as tests of the app | ☑ Builds from a per-style vocabulary, with a filter sweep, noise riser and drops that sometimes burst open. Hold-to-build dropped (18 Nov): the author prefers transitions and evolution, so builds become something the music does by itself |
| 7a | **Evolution and morphs** (added 18 Nov). Pieces evolve instead of looping; pieces morph into each other over bars, DJ-style; every piece takes its own shape | Chapters change while keeping tempo and hook rhythm; tempo glides between pieces; several shapes per style | ☑ Chapters (new progression, lengths, shape, developed hook, key lift) set by an Evolve lever; eight-bar morphs with one gliding tempo and parts handed over in turn; forms varied by moves (middle eight, breakdown, drum break, doubled chorus, shorter road). Still to come: builds and drops chosen by the evolution itself, and morphs that bridge keys. 19 Nov: scenery (`src/compose/scenery.ts`): chapters are the motorway or a detour (backroad, hills, lake, castle) changing mood, harmony, tempo and pattern, chosen by how restless the dial says to be, or asked for by name |
| 7b | **More styles and rhythms** (added 18 Nov, pulled forward from Phase 2). UK garage, liquid drum and bass, trap, amapiano, reggaeton, each with its own drummer; an 808 and a log drum | Each style renders at the mix targets; part levels in line with the house styles; existing styles unchanged note for note | ☑ Then bossa nova, café jazz and ska (swung eighths, a walking bass): fifteen styles in four groups; drummers in `src/compose/grooves.ts`; triplet hi-hat rolls left unswung |

### Milestone B: the toy face

| # | Step | Check | Status |
|---|---|---|---|
| 8 | **The timeline.** The scrolling energy blocks as the main view: height for energy, colour for mood, sections labelled, the future painted in as soon as it's known | Screenshot checks for each state; blocks match what plays | ◐ The main view: blocks per beat with the piece's own energy, section names, and every pending change marked ahead |
| 9 | **Levers.** Energy and mood as large controls, each counted in, shown ahead on the timeline, demonstrated on first use | A change is heard on the next bar line and seen at once | ◐ Energy and mood up front; variation, each time round (was Evolve, now explained, and each new round says what changed), hook sound and build & drop under More controls (18 Nov). Each lands on the next bar line and is marked ahead. Demonstrations still to add |
| 10 | **Player lanes.** Lock and re-roll per player, shown beside the timeline | Re-rolling one player changes only that player | ☐ |
| 11 | **Proposals and responses.** The computer proposes; keep, skip, again, that bit, more like this, something else, pick one; a library of kept sketches | Every response recorded with time and sketch; kept sketches reopen exactly | ◐ Another one, reactions (five on 18 Nov, three on 19 Nov: Love, Samey, Off; badges on the timeline) and a like dial drawn as a line on the timeline that also steers the journey, Stay here, Keep (with settings and place, reopening where it was kept), Build & drop, Record; every press says what it did, and every response is stored with its piece, section and bar. Again! and That bit! retired (18 Nov) |
| 12 | **Hit-craft critic.** Candidates scored (including contrast of colour); an exploration share | Critic scores agree with blind preferences more often than chance | ◐ `src/compose/critic.ts` (18 Nov): seven named measures (hook early, singable, by step, on the chords, a lilt, simple chords, nothing jarring, comes home). Play, Another one and style changes take the best of six; one in five explores. Picks better than chance by its own measures (test); agreement with blind preferences still to test by ear |
| 13 | **Taste model v1.** Starts from what the listening tests found; learns from responses; visible and clearable | The fifth proposal is judged closer to taste than the first | ◐ `src/app/taste.ts` (18 Nov): style, tempo, mood, chords and tune instrument, learned from keeps, recordings, likes, stays and quick skips; says what it thinks under "What Kumobeat has learned", with Forget it; leans proposals and Surprise me. A simulated listener's fifth proposal suits them better than the first (test); the real test is the author's |

### Milestone C: the drive (added 19 Nov)

The direction after the author's play on 19 Nov ([DIRECTIONS.md](DIRECTIONS.md), thread 2): the music as a journey
through a colour space, steered rather than only reacted to, with transitions that slide like a car changing lanes or
stop and restart like a turn at an intersection. It brings forward parts of Phase 2 (strip and enrich), Phase 3 (maps
and journeys) and Phase 4 (transitions and endless play), in the form the toy needs. The scenery of step 7a is its
first sketch.

| # | Step | Check | Status |
|---|---|---|---|
| 18 | **Quick fixes from play.** Off renamed Ugh; a scenery button lights at once and counts down the bars until it arrives; the lake's pad plays in every mix; a hook rider keeps the tune a steady amount above the band | Browser check: the button is lit within a frame, with a countdown; stems: hook-to-band level within ±1.5 LU across instruments, styles and scenes | ☑ Ugh; buttons lit at once with "in N bars"; the lake's pad in the hip-hop mix; a hook rider (`src/sound/worklets/rider.worklet.ts`) holding the tune about 2 dB under the band, measured as the ear hears a melody (notes when they sound, struck ones included). Unridden the tune ranged 23 dB across styles; ridden, every style is within 5 dB of the target over a whole piece (checked in `check:sketch`); the marimba and the hip-hop mix's kalimba raised 8 dB |
| 19 | **Deeper styles.** Every style gets carries (drum fills, bass approaches and walks, turnarounds, passing chords, pickups into sections) and a range from stripped back to rich (jazz to James Brown and back); "simple chords" becomes a per-style lean, not a global rule. Bossa nova, café jazz and ska first, tuned by ear | Each style has fills at phrase ends and approaches into chord changes (tests); the richness range is audible from one end to the other (A/B); the author's listening round | ◐ 19 Nov: carries in place, tested (`tests/unit/carries.test.ts`): pickups at four bars, fills at eight, tom or brush fills into new sections in every groove style; bass lead-ins into chord changes that rub with nothing; comping that changes bar to bar (a jazz comp for café jazz) and pushes into chord changes an 8th early, the bass and pads going with it; a per-style lean to rich chords (bossa nova 0.5, café jazz 0.6, ska 0.2, others simple), flat ninths played as sevenths. The stripped-to-rich range moves into step 20 as the richness dimension. Waiting for the author's listening round |
| 20 | **The colour space.** A continuous map the music sits in: mood, energy, density, richness, pattern feel (straight, broken, half time), tempo, warmth, space. Styles are regions; places (lake, hills, city…) are points; the music has a position and a heading, and every player reads its position continuously | Moving the position by a small step changes the music by a small step (tests on each dimension); scenes rebuilt as places in the space | ◐ 19 Nov: richness (stripped ↔ rich), feel (straight ↔ broken ↔ half time) and warmth join the intent bus; every player reads richness (chords thin to triads and fewer strokes, or gain ninths and extra strokes; the bass keeps to the main beats or leads in more; the tune is plainer or more ornamented; fills fewer or more), the drums read feel hit by hit, and warmth softens the top. The scenes are now places with coordinates in all of these, sliding between them over their own distance (a lake or backroad is a slip road of six to eight bars). A Richness lever beside Energy and Mood. Tested at both ends for every style (`tests/unit/colour.test.ts`). Still to come: space (room and width), and a free position to steer (the colour map, step 25) |
| 21 | **Manoeuvres.** Transitions as a library: change lanes (parts swap one by one, keys bridged through a shared chord, tempo glides), slip road (a long cross-fade into somewhere else), tunnel (muffled, then out), turn (slow down, ring out, a breath, start again), fade-out. Patterns cross-fade hit by hit. Style changes use them too | No transition changes key, tempo and pattern in the same bar unless it is a turn or a tunnel (test); key bridges always pass through a shared chord (test); the author hears changes as slides | ◐ 19 Nov, first part, after "it feels like there is a struggle getting from where you are to where you want to be": a new piece or style is put in the key of its style sharing the most notes with the one playing (DJs' harmonic mixing), lands on a phrase line and enters at a phrase start; a change of scenery slides over four bars (energy and density ramp, the drum pattern and tune change hit by hit, tempo glides over four bars) and eases out again on the way back; where one chapter hands to the next on another chord, its last two beats play that chord's dominant (a turnaround, `src/compose/bridge.ts`), the bass and tune going with it. The theme carries through every chapter and scene ("the same car"). Then (19 Nov, night) the four manoeuvres for a new piece: lane change, tunnel, turn and fade-out (`switchTo` in `src/engine/live.ts`). Still to come: a slip road (a long cross-fade), and hearing them all |
| 22 | **Listening modes.** One continuous drive, a DJ set (pieces blending), an album (tracks with endings and new starts); the mode chooses the manoeuvres | Each mode runs for 30 minutes without a gap or a jolt (browser soak); the author's listening | ◐ 19 Nov: "Listen as" Drive, DJ set or Album. The drive changes piece only when asked (lane changes); a set moves on every three to four and a half minutes, a third of the time to another liked style (through a tunnel); an album plays tracks of two and a half to three and a half minutes, ending with a fade (or a turn when you ask for the next). Browser checks for the turn, tunnel and fade. The 30-minute soak and the author's listening are still to do; 20 Nov: `check:soak`, ten minutes in each mode in the real app: no stalls, no gap of silence over 2 s, no page errors, the set and the album moving on; the album's clock lagged 2.0 s while other checks loaded the machine, 0.02 s alone |
| 23 | **Hooks that travel and return.** Head, travel, head: the hook stated, drifting further with the noise sheet the longer the journey, and coming back recognisably at landmarks; small catches (answers, stabs, fills) scattered by the noise sheet | The returning hook matches its statement (test); drift grows with distance (test); "music that keeps you listening" by ear | ◐ 19 Nov: the theme carries through every chapter (step 21's "same car"); back on the motorway after a detour it comes home undeveloped; from the fifth chapter developments combine (sequence, inversion, new ending), so it travels further; catches: where the tune rests, the keys sometimes answer the end of its call, softly, on the chord, more often the richer it is (`tests/unit/travel.test.ts`). By ear still to come |
| 24 | **Classic synth voices, and a wordless voice.** Warm analog-style lead, chorused pad and strings, brass, string ensemble, acid line, soft square, FM bells; the order map drives oscillator drift, filter and envelopes; timbre follows the colour space continuously. A synthesised singing voice without words (ooh, aah, mm, la: a source through vowel filters, with vibrato, scoops and breath from the order map) as a tune instrument and a choir | Each voice meets the mix checks; blind A/B against the recorded instruments | ◐ built 19 Nov: every voice in tune, level-matched and held by the hook rider; the singer's phrasing (scoops, slides, vibrato, swells, falls) also drives the recorded winds and bowed strings. 19–20 Nov: consonants and scat (held vowels, a syllable a note, or scat that re-rhythms the tune with ghost notes), borrowed as tonguing, bite and a filter click; a plunger mute for brass; horns tongue every note and stop the short ones; the voice crisper. `check:voices`, 50 checks. Heard: "scat and consonants definitely adding something", the voice "a better feel". Blind A/B still to do |
| 25 | **The colour map view.** A free-form map to drag across, with the places on it and the music's position and heading; replaces most sliders | Dragging is heard within a bar and seen at once; the author steers without the sliders | ◐ 19 Nov: `src/ui/colourmap.ts`. Across dark to bright, up calm to intense; the places where they belong (relative to the piece's own colour, the motorway); the music a glowing dot with a trail, gliding; drag to steer (energy from the next bar, a change of mood on the next phrase line with a turnaround into it); tap a place to go there; arrow keys when focused; Let go hands energy back to the piece. Richness beside it; Energy and Mood sliders moved under More controls. Browser checks: drawn, drag steers, tap goes. The author's test is still to come |
| 26 | **The road view.** Driving into the music: road posts passing on the beat, scenery on the horizon before it arrives, signposts for what's coming; steer (colour), accelerate (energy and tempo), change lane (variation), radio (style), weather (mood), cabin warmth, horn and lights (one-off moments), exits (richer), tunnels, mountains, city, countryside; autopilot with the wheel always yours to take | Every control is heard within a bar and shown ahead; glanceable, and works if left alone (the author's test) | ◐ 20 Nov: the view, in the timeline's place (V switches): posts on the beat, a tall one at each bar; the next ten bars' scenery on the verges and the horizon; signposts for sections, rounds, exits to a change of scenery, the next piece and what was asked for; sky from mood and warmth, clouds and a wider sky with air, dust and rough verges with earth; a build climbs a crest and the drop flashes over it; the car drifts as the music moves on the map; all eight scenes (`lab/road.html` renders them). Then (the drive centre): the styles as turnings either side, a dashboard of six dials, and each style's own country on the motorway. Not yet: the driving controls (accelerate, lanes, radio, horn and lights), autopilot shown |
| 27 | **The dial as a search.** When the dial rises, the music remembers where it is in the colour space; when it falls, it moves away; over minutes it climbs towards what the listener likes, within a style | A simulated listener's dial leads to their preferred region (test); the author can "drift towards something I like" in ska and bossa | ☐ |
| 28 | **Air and earth.** Space (close ↔ vast: reverb, a long hall, width, a sheen) and grit (clean ↔ driven, the middle only) as dimensions of the colour space; an Earth ↔ Air lever; Clouds and Quarry as places; the four humours named on the map | Tail, width, harmonics and loudness within 2 LU (`check:elements`); the author's listen | ☑ 19 Nov; after "earth too scratchy at the bottom" and "air could be more open" (19 Nov), the bass and kick kept clean, the hall longer and wider. Heard once before the fixes |
| 29 | **Guitars.** A plucked string (Karplus–Strong) into five amps and a bass guitar; chord shapes as a guitarist holds them, power chords; strums with dead "chk" strokes and palm mutes; a singing lead; a twelve-string jangle | In tune, level-matched to the piano, the pluck and the synth bass; sweeps, chokes, mutes, grit (`check:guitar`, 25 checks) | ☑ 19 Nov. Heard: "good for grunge, less so for British beat" (since: the clean twelve-string) |
| 30 | **The arrangement.** Backing singers (a harmony a third or sixth under, stacked in two for 70s pop and the Celtic air; oohs; an echo where the tune rests), a counter-melody, and each style's accent instrument (punches with the drums, answering fills); twin guitars in metal; never in the first statement, in stretches by the noise map | No rubs with the tune, bass or chords; harmonies at a third or sixth; counter-melodies contrary, never a second from the tune (`tests/unit/arrange.test.ts`) | ◐ 19–20 Nov; levels set by reasoning, to be measured; not yet heard |
| 31 | **More styles.** British beat, grunge, metal; Motown, funky soul, funk; disco, Euro-disco pop; furniture music, the Celtic air (styles in the spirit of the music, not anyone's songs); melodic, walking, funk and drone bass lines; rock, metal, Motown, funk and disco drummers | Each style's signature in its notes (`guitar`, `soul`, `disco-air`, `bass` tests); all twenty-five render at target (`check:sketch`) | ☑ 19–20 Nov. Heard: "Funky soul… Euro-disco pop is a good addition"; British beat's bass "needs a bit more" (since: the melodic bass) |
| 32 | **Phrasing with the beat.** In sharp-beat styles the tune is detached, accented with the beat and the off-beats, a syllable a note, few slides, swinging with the band | Ska's tune detached and sliding less than half as often as bossa's (`sing.test.ts`) | ☑ 20 Nov. Heard in ska: "definitely better, more like a vocal singer" |
| 33 | **Three-four and six-eight time**, then Irish folk (jigs, reels) and chanson (the waltz) | A waltz and a jig play in their metre (bars last their beats, the oom-pah-pah, the jig's two beats and eighths: `triple.test.ts`); the author's listen | ◐ 20 Nov: bars of twelve steps at a scaled tempo, their own players (`compose/triple.ts`); an Irish jig and a musette waltz; reels and polkas in pub folk (step 39). Not yet in triple time: the arrangement, chord variation, silences, scenery's drum reshaping |
| 34 | **A photo to a style.** Read a photo's colours into the colour space (colour first; a local image model later) | A lab page: drop a photo, see the palette, where it lands and three styles with reasons | ☐ |
| 35 | **Crooning and call and response.** A crooner phrasing (behind the beat, held line ends, swell, late vibrato), tune rhythms with room, every call answered by the group or the band; Motown's plaintive line (a cry up to the long top note, a sigh down); a swing crooner style | Calls answered (`croon.test.ts`); Motown's tune cries in most pieces; the author's listen | ☑ 20 Nov |
| 36 | **Structural silence.** Stop-time, a pause before the chorus, an a cappella bar, the false ending, by each style's appetite and the noise map | Each plays as it should, never in an intro (`silence.test.ts`) | ☑ 20 Nov (four-four styles) |
| 37 | **Words that don't matter.** Each piece's chorus sings its own Latin-like lyric (lorem ipsum and old Latin), the same syllables on the same notes every time | Every chorus sings the same words where it plays the same notes (`words.test.ts`) | ☑ 20 Nov |
| 38 | **The minor verse and the major chorus.** A verse may take its own progression in the key, the tune refitted (Euro-disco pop's relative-minor verses) | The verses start on the relative minor, the choruses at home (`disco-air.test.ts`) | ☑ 20 Nov |
| 39 | **Pub folk.** Banjo, tin whistle and accordion; the oom-pah and the polka strum; gang vocals; a Folk group | The oom-pah and the gang in the notes (`folk.test.ts`); levels matched (`check:voices`, `check:guitar`) | ☑ 20 Nov |
| 40 | **The elements on the map.** Fire, water, air, earth at the edges; hot, dry, cold, wet in the corners; a Forge; the map's left and right lean earth and air | The map draws them; the scenes in place | ☑ 20 Nov |
| 41 | **Record what you just heard.** A rolling buffer of the last minutes of audio and notes: Keep that (30 s to 2 min), then Record onwards | The last minute saved matches what played | ☑ 20 Nov: the recorder listens from Play, keeping three minutes (audio as 16-bit, and the notes); ⟲ Keep that (J) saves the last 30 s, 1 or 2 min, mastered, with its MIDI; Record carries on as before (browser check: 30.1 s, −14.1 LUFS) |
| 42 | **The noise map under the lid.** The order field and the composer's leans as strips; re-roll, scale, paint tighter or looser as an overlay | A painted area plays tighter; re-rolled pieces differ and repeat | ☑ 20 Nov: under the lid, two strips (eight players' looseness, eight kinds of choice) with a cursor and the sections; drag to paint tighter or looser, Re-roll, Area size ×¼ to ×4. The map's areas now count: each player 0.5× to 1.5× the Variation lever (1× on average, as before). The touch follows at once, the composer's leans from the next time round (`noisemap.test.ts`, browser check) |

Order: 18 and 19 first (they make what exists better); then 20 and 21 together (the space and the ways of moving
through it); 22 and 23; 25 before 26 (the flat map before the road); 24 alongside; 27 once the space exists.

### Milestone D: release

| # | Step | Check | Status |
|---|---|---|---|
| 14 | **Under the lid.** Read-only step grid per section | Grid matches what plays | ☐ |
| 15 | **Export.** WAV mix, stems, MIDI, at the loudness targets | Two independent MIDI readers; stems sum to the mix; loudness and true peak within target | ◐ Record in the toy: what you hear as a mastered WAV (−14 LUFS) and MIDI with the tempo as played. The sketch lab exports whole pieces. Stems still to do |
| 16 | **Projects.** Save and open, autosave, undo and redo, version migration | A saved project renders identical audio after reload | ☐ |
| 17 | **Acceptance.** The author first; then sessions with people in their early twenties | DESIGN_PLAN section 7 acceptance criteria met | ☐ |

## Later phases (outline)

Detailed steps are written when each phase starts.

| Phase | First steps |
|---|---|
| **2. Dig and strip** | Source-record families; crate view; chopping as material; loose/tight. (Strip and enrich, and trap and garage, came forward into Phase 1) |
| **3. Conductor and landscape** | Bring in BackgroundGenerator's core as a shared module; the scenery rendered as layered, textured landscapes; drawn routes and emotion curves; other journeys (flight, space) as other views of the same map. (The colour map, journeys and the road view came forward into Phase 1, milestone C) |
| **4. The DJ** | Sets with an arc across an hour; generated bridges between distant keys and tempos; endless mode steered by the room. (Transitions and the DJ listening mode came forward into Phase 1, milestone C) |
| **5. Moving** | Mobile measurements (latency, sensors); cadence detection; follow and lead tempo modes; microphone level and spectrum; camera movement |
| **6. User leads** | Tap and pad input; beatbox and hum transcription; development of user material; editable grid; Web MIDI output |
| **7. Devices together** | Shared clock and intent over WebRTC; role assignment; taste negotiation; acoustic play-along |
| **8. Voice** | A synthesised voice without words (ooh, aah, mm, as a tune instrument and a choir); vocal chops; a vocoder-style lead; then words, and the user's own recorded voice. See DESIGN_PLAN section 8 |

## Possible extensions

- Native desktop app (Tauri) and plugin (VST3/CLAP) from a Rust port of the composer and sound engine.
- Melodic similarity check against a database of known melodies.
- An AI audio model as an optional renderer.
- Music videos rendered from the landscape.
