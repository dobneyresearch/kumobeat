# Sound proof (step 0.3)

17 November 2026, Firefox (snap) on the desktop test machine, 48kHz. Everything is synthesised: no samples.

## How to hear it

- **Live:** `npm run dev`, then open http://localhost:5180/lab/sound.html in Firefox and press **Play loop**. It loops
  the 8 bars through the real-time engine.
- **The mastered file:** `npm run render:proof` writes `docs/feasibility/audio/sound-proof.wav` (the loop twice,
  mastered) and one unmastered WAV per part (`stem-kick.wav` and so on). The lab's **Render** button downloads the same
  file. Audio files aren't committed; they rebuild from the code.

**Comparing fairly.** The file is mastered to −14 LUFS, the level Spotify and YouTube play everything at. Play it
straight after a Stromae track on either service at the same volume setting. Listen for:

1. **Kick:** does it punch, and does it sit under the music or fight it?
2. **Bass:** is it felt, and can you follow it on laptop speakers?
3. **Keys and hook:** do they sound like instruments or like a ringtone?
4. **Space and width:** does it feel like a room or a box?
5. **Top end:** are the hats crisp or fizzy?
6. **Overall:** would you believe this came from a studio, from a bedroom producer, or from a 1990s game?

## The loop

A minor, 122 BPM, Am–F–C–G, with light swing (8% of a 16th) on the off-beat 16ths:

- Bars 1–2: kick, hats, shaker, bass.
- Bars 3–4: clap and electric piano join.
- Bars 5–8: pad, hook, congas and open hats.

## Measurements (final version)

| Measure | Result | Typical for a mastered dance track |
|---|---|---|
| Integrated loudness | −14.0 LUFS (ffmpeg agrees with our meter) | −14 after streaming normalisation |
| True peak | −2.8 dBTP | ≤ −1 |
| Peak to loudness ratio | 11.2 dB | 8–12 |
| Limiter gain reduction | 0 dB (the mix arrives with headroom) | Light |
| Spectrum, re 1 kHz (octave bands) | 63 Hz +19, 125 +13, 250 +10, 500 +6, 2k −5, 4k −9, 8k −9, 16k −16 | Roughly −4.5 dB per octave: 63 ≈ +18, 8k ≈ −13, 16k ≈ −18 |
| Stereo | Correlation 0.96, side 17.5 dB under mid, low end mono (side −41 dB under 120 Hz) | Correlation 0.7–0.95, low end mono |
| Offline render | 3.5 s for 31.5 s of audio (9× real time); mastering 0.9 s | — |

The top end is still about 4 dB brighter than typical at 8 kHz, and the stereo image is on the narrow side. Both are
choices to revisit by ear.

## What changed along the way

The first render met every automated check (−14 LUFS, true peak under −1) but the numbers showed a poor mix:

| Problem | Evidence | Fix |
|---|---|---|
| The kick was saturated into a flat, square-ish boom | Kick alone: peaks only 6 dB above its loudness | Gentler kick saturation, shorter tail |
| The master saturator was fed at full scale and squashed every peak | Whole mix: peak-to-loudness ratio 5.5 dB | Master fader moved before the saturator |
| Hook, hats, clap and keys were buried | Hook 22 dB and hats 20 dB under the kick | Rebalanced |
| Too much sub, a dip at 2–4 kHz, too bright above 8 kHz | Octave-band spectrum against typical dance spectra | Less sub on the bass, more bass harmonics, a 3 kHz presence lift, quieter and softer hats, a −4 dB master high shelf at 8 kHz |
| Almost mono | Correlation 1.00, side 29 dB under mid | Stereo chorus on keys, pad and hook; wider percussion; louder reverb return |

**Lesson for the project:** loudness and peak targets are easy to hit with a bad mix. The checks that matter are
balance between parts, peak-to-loudness ratio, spectral shape and width. `tools/analyse-audio.py` reports all four and
draws a spectrogram, and these become automated checks for every style family in Phase 1.

## Tools

- `npm run render:proof`: render, master and measure, in headless Firefox.
- `python3 -I tools/analyse-audio.py file.wav [--png out.png]`: loudness (via ffmpeg), peak-to-loudness ratio,
  octave spectrum, stereo width, and a spectrogram.

## First listening (17 November 2026)

The author's reaction: **"very bright"**, the bass **"a touch too loud where there is only bass"**, and otherwise OK
but **"a little bit like telephone music"**: competent, clean and generic, with nothing that jumps out.

Changes made straight away:
- **Darker baseline:** master high shelf −6 dB at 7 kHz (was −4 at 8 kHz), hats low-passed at 9 kHz and 3 dB quieter,
  shaker 2 dB quieter. 8 kHz now sits at −12 re 1 kHz (was −9), close to typical.
- **Bass in bars 1–2** plays 25% softer, where nothing else covers it.

"Telephone music" could come from four places: sterile sounds, generic music, the bright top, or rigid timing. Rather
than ask for a critique, a **blind A/B listening test** (http://localhost:5180/lab/listen.html) changes one thing per
question and asks only which version is preferred, at equal loudness:

| Question | The change |
|---|---|
| Warmth | Tape saturation and wow, slight analogue pitch drift, a room on the percussion, softer keys, a faint hiss bed |
| Harmony | Am9–Dm9–Fmaj9–E7♭9 (a minor cadence with a dominant pulling home) instead of Am–F–C–G |
| Keys | A syncopated broken-chord piano riff instead of block chords |
| Groove | The order map loosens timing and dynamics (the kick stays exact; keys sit slightly behind the beat) |
| Darker | An even darker top end |
| Combined | Everything the listener preferred, against the original |

Results save to `docs/feasibility/listening/`. This is also the first try of Kumobeat's own idea: people respond
better than they describe.

### Results (one listener, one pass)

| Question | Preferred | Listening time A / B |
|---|---|---|
| Warmth | The original | 25 s / 18 s |
| Harmony (richer chords) | The original | 17 s / 11 s |
| Keys (piano riff) | The original | 13 s / 14 s |
| Groove (order map) | **The change** | 15 s / 9 s |
| Darker still | The original | 17 s / 14 s |
| Combined (groove alone, again) | Couldn't tell | 15 s / 16 s |

**Reading it.** One pass per question is a single coin toss for subtle differences, so no single answer is strong
evidence; the groove result not repeating in the last question shows exactly that. What the set does say:
- None of the changes made the loop obviously better, so "telephone music" isn't cured by mix polish (warmth, top end)
  or by tweaks to the notes.
- The darkened baseline is now dark enough; going further was not preferred.
- The simpler, familiar progression held its own against richer harmony, which fits the reference (Stromae's loops are
  simple).
- The sounds themselves weren't tested: every version used the same synthesised piano, pluck and drums.

**Next:** test the sources. Step 0.4 brings in free sampled instruments (a real piano first, then drum one-shots) and
asks the same A/B question, synthesised against sampled. Later tests will repeat each pair several times, so a
preference can be told from a guess.

## Verdict on synthesis

**Synthesis and mixing are workable but not yet convincing.** The quality question moves to step 0.4.

## Step 0.4: a sampled grand piano

**The sounds.** The Salamander Grand Piano V3 (a Yamaha C5, recorded by Alexander Holm, CC-BY 3.0): 100 samples, C1 to
C7 in minor thirds at 4 of its 16 velocity layers. `tools/fetch-piano.sh` downloads them; `tools/make-piano.py` finds
each note's attack (4–11 ms in), cuts to 8 seconds with a fade and encodes Opus at 160 kbps: 17 MB in
`public/sounds/piano/`, credited in `public/sounds/CREDITS.md`. Velocity layers keep their natural loudness.

**The sampler** (`src/sound/instruments/sampler.ts`) picks the nearest velocity layer and the nearest recorded pitch
(retuned by at most a semitone and a half), smooths level between layers, and releases like a damper. In Firefox all
100 samples load and decode in 0.9 s.

**A fair comparison.** The piano is level-matched in the mix to the synth it replaces (within 0.2 LU, measured on
stems), and every variant is mastered to −14 LUFS.

**Listening test 2** (http://localhost:5180/lab/listen.html): four comparisons, each asked **three times** in shuffled
order with sides swapped at random, and nothing revealed until the end. 3 of 3 is a real preference; 2 of 3 is a lean.

| Comparison | Original | Change |
|---|---|---|
| Piano chords | FM electric piano | Grand piano |
| Piano hook | Synth pluck (piano chords) | Grand piano (piano chords) |
| Piano riff | Piano block chords | Piano broken-chord riff |
| Groove | Piano, on the grid | Piano, with the order-map groove |

The sound lab (http://localhost:5180/lab/sound.html) now has the same choices as checkboxes, for playing freely.

**Results (17 November 2026, three passes each, sides randomised):**

| Comparison | Chose the change | Chose the original | Reading |
|---|---|---|---|
| Grand piano chords instead of the FM electric piano | **3** | 0 | Clear preference for the recorded piano |
| Hook on the piano instead of the synth pluck | 0 | **3** | Clear preference for the pluck: the hook wants its own sound, apart from the chords |
| Piano riff instead of block chords | 0 | **3** | Clear preference for block chords, as in the first test |
| Order-map groove | 1 | 2 | No clear preference (with the first test: 2 for, 2 against or unsure) |

(The piano-chords change happened to fall on side B all three times, so side and change can't be fully separated for
that row; across all twelve answers B was chosen 7 times and A 5, so there is no strong side habit.)

**What it means:**
- **Recorded sounds matter.** The one thing that consistently beat the original was replacing a synthesised
  instrument with a recording. "Telephone music" was largely the synthesised keys.
- **Contrast between parts matters.** Piano chords with a piano hook lost every time to piano chords with a synth hook.
  A hook needs its own colour, which becomes a hit-craft rule.
- **The author's taste is direct:** simple progressions and block chords beat richer harmony and busier riffs, twice
  each. That is the first real data for the taste model.
- **The groove is too subtle to judge yet** at house's tight settings (at most 14 ms). It is tried again where feel
  matters more: hip-hop swing and lazy timing, and at larger amounts.

**Changes:** the proof loop's chords are now the grand piano by default; the hook stays on the pluck.

## Step 0.4 continued: the sound library

Found, licence-checked, downloaded per file, converted and checked on 17 November 2026. Audition everything at
http://localhost:5180/lab/sound.html's sister page, **http://localhost:5180/lab/sounds.html** (pads for every drum, a
groove per kit, chords and arpeggios for the pitched sets). Credits: `public/sounds/CREDITS.md`.

| Set | What | Licence | Size |
|---|---|---|---|
| Drum kit | Salamander Drumkit: 14 voices with several takes each (20 closed hi-hats per layer in the original) | CC-BY-SA 3.0 | 3.0 MB |
| Hand percussion | VCSL: 37 voices: congas, quinto, tumba, bongos, claps, shakers, tambourine, cowbell, claves, cabasa, cajon, agogo, guiro, woodblock, snare | CC0 | 2.5 MB |
| Grand piano | Salamander (above) | CC-BY 3.0 | 17 MB |
| Upright piano | VCSL Yamaha upright: the classic lo-fi hip-hop sound | CC0 | 5.7 MB |
| Vibraphone | VCSL, soft mallets: house and lo-fi colour | CC0 | 2.7 MB |
| Kalimba | VCSL, Kenya: an Afro-Caribbean and lo-fi colour | CC0 | 1.0 MB |

**The sampler** now rotates through recorded takes so repeated hits never sound identical, plays drums only at their
exact pitch (General MIDI numbers, with named extra voices), lets a closed or pedal hi-hat choke an open one, and never
plays louder than the hardest recording. Pitched sets are trimmed at the audible attack (low notes build up over about
10 ms above a faint noise floor); drums at their first transient.

**Looked for and not found (yet):**

| Wanted | Why not | For now |
|---|---|---|
| Electric piano (Rhodes, Wurlitzer) | The best free one, jRhodes3d, is licensed non-commercial only | The synthesised FM electric piano |
| Real room reverbs | OpenAIR (CC-BY) has music spaces, but its site's security certificate has expired, so downloads couldn't be verified; other CC-BY sets are offices recorded for speech research | The generated reverb |
| Strings | VSCO 2 (CC0) has them, but only as a 1.9 GB download | Synth pads |
| Electronic drum machines (808, 909 recordings) | Recordings of commercial machines have unclear rights | The synthesised 808/909-style drums, which stay the house and trap kit |

**Check:** `npm run check:sounds` loads every set in Firefox and confirms every drum and percussion voice and a range
of pitched notes render, start within 5 ms and don't clip. If it fails, the next steps are: better kick and clap synthesis (layered
transients), a sampled piano or electric piano from a free library (step 0.4), and a convolution reverb from a real
room impulse response.

## Listening test 3: recorded drums, and a hip-hop loop

**A second proof loop: boom-bap.** 90 BPM, heavy swing (20% of a 16th), A minor with two bars per chord, the upright
piano (left-hand root, held chord, lazy stab), a low bass under the kick, a quiet vibraphone hook in bars 5–8, and the
warm mix with no sidechain pumping. Its first render was thin and muffled (63 Hz only 5 dB over 1 kHz, the vibraphone
dominating); after moving the bass down an octave, pulling the vibraphone back and easing the filters, it measures
63 Hz +14.5, peak-to-loudness 10 dB, with the dark top lo-fi is known for. Both styles are in the sound lab
(http://localhost:5180/lab/sound.html): pick the style, and tick the recorded kit or percussion.

**Fair levels.** Each recorded part is trimmed to the loudness, in the mix, of the synth it replaces (soloed stems,
within 1 LU; `?auto=calibrate` in the sound lab measures and reports the trims, which needed three passes because the
drum-bus compressor responds to level). Kicks are matched by plain energy rather than loudness, because loudness
deliberately discounts the low boom that makes up most of a kick; both methods asked for about the same boost (the
recorded kick is quieter, not thinner: its energy peaks at 63 Hz).

**The test** (http://localhost:5180/lab/listen.html, nine questions):

| Comparison | Original | Change |
|---|---|---|
| Euro house percussion | Synthesised clap, shaker, congas | Recorded clap, shaker, congas |
| Boom-bap drum kit | Synthesised 808-style kick, snare, hats | The recorded acoustic kit |
| Boom-bap groove | Recorded kit on the grid | A lazy, human groove: snare 16 ms and keys 20 ms behind the beat, hats wandering |

**Results (17 November 2026):**

| Comparison | Chose the change | Chose the original | Reading |
|---|---|---|---|
| Euro house: recorded percussion | 0 | **3** | Clear: the synthesised clap, shaker and congas suit house better |
| Boom-bap: recorded drum kit | 2 | 1 | Inconclusive: explained entirely by a habit of picking A (below) |
| Boom-bap: lazy groove | 1 | 1 (and 1 can't tell) | No preference, for the third test running |

**A side habit.** Side A was chosen in 7 of the 8 answers, and A was always the version heard first. The boom-bap kit
result follows that habit exactly (the change was on A twice and chosen; on B once and not chosen), so it says nothing
about the kit. The house percussion result goes *against* the habit once, so it stands. From now on each question
starts on a random side, and the side heard first is recorded.

**What it means:**
- **Recorded instruments aren't automatically better.** The piano won because it replaced a weak synth; in house the
  synthesised percussion won, because electronic percussion is part of the style. Each family keeps the sources that
  suit it.
- **The groove is not a lever for this listener.** Across three tests and five comparisons it has never been
  preferred consistently. It stays in the engine (it costs nothing and the order map is central to the design), off by
  default, and will be tried with other listeners and at larger amounts before anyone relies on it.
- **The boom-bap kit is undecided.** It defaults to the recorded kit, as boom-bap traditionally uses sampled acoustic
  drums, and goes into the next round of tests with other listeners.
