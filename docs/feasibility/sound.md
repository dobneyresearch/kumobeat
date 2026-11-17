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

## Verdict

**Pending the author's listening test.** If it fails, the next steps are: better kick and clap synthesis (layered
transients), a sampled piano or electric piano from a free library (step 0.4), and a convolution reverb from a real
room impulse response.
