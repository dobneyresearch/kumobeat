# Decisions

Settled choices and why, so they aren't reopened without a reason. Newest first.

| Date | Decision | Why |
|---|---|---|
| 18 Nov 2026 | **The live engine composes each bar just in time on the page, not in a worker** | A bar takes under 1 ms to compose (step 0.5); a worker would add messaging for no gain. Revisit if composition grows heavier |
| 18 Nov 2026 | **A piece at a new tempo starts a new run on the bar line** | A scheduler runs at one tempo; handing over at a bar line keeps tempo changes seamless |
| 17 Nov 2026 | **Three more styles: Euro pop (Andalusian cadence with a borrowed major V), Afro house (a recorded percussion section on the son clave, pad chords, marimba hook) and nu-disco (octave bass, off-beat stabs)**, with playing styles for bass, chords and percussion, and borrowed chords in progressions | The author asked to extend the musical range before the toy; Euro pop is closest to what they listen to |
| 17 Nov 2026 | **Sound variation defaults to 0.7** | The author: "the variation up a notch from your default is a bit more pleasing to the ear". First entry for the taste model |
| 17 Nov 2026 | **The sampled kick is damped from 80 ms; hip-hop bass notes are at most three 16ths and ease off as they hold** | "A boom ring on that bass": the kick rang for 300–625 ms into the bass; now about 175 ms |
| 17 Nov 2026 | **Every hook instrument is levelled by measurement to about 1 LU under the chords** | The grand-piano hook sat 7 LU under the piano chords in Euro house, the kalimba 10 |
| 17 Nov 2026 | **Hip-hop low end: the sampled kick tuned up three semitones (43 → 50 Hz), the bass range raised (G♯1–G2), steep 42 Hz high-passes, the bass well under the piano** | The author still heard clipping. Per-part measurement found the bass 11 dB louder than anything else and the kick and bass colliding at 43 and 49 Hz; loudness matching kept pushing the sub back up. Now 20 dB less below 44 Hz, and more punch than house |
| 17 Nov 2026 | **Softer pluck, hooks a fourth lower, and a hook-sound choice in the sketch lab** | "The plinky piano gets to me a bit" |
| 17 Nov 2026 | **The order map drives the sound of each hit (tone, length, level), on by default at 0.6 in composed pieces**, as well as bar-to-bar variation | The author couldn't hear timing deviations but did hear identical hits as "too much of the same" |
| 17 Nov 2026 | **Intros are short and open with the hook; the full hook arrives within 40 seconds** | "The intro is a catch and if it's dull you give up" |
| 17 Nov 2026 | **Warm mixes saturate gently (master 1.3, music bus 1.0)** | The author heard the hip-hop low end clipping; measured as low-end crest 8.7 dB against 11 in house |
| 17 Nov 2026 | **Presses are quantised and counted in; a tap does the whole build; drops land on the next beat by default** | Step 0.8: the author couldn't time the start and found the drop late. Timing is the system's job |
| 17 Nov 2026 | **Each family keeps the sources that suit it**: house keeps synthesised percussion; boom-bap defaults to the recorded kit (undecided) | Test 3: synthesised house percussion won 3–0; the boom-bap kit result was explained by a side habit |
| 17 Nov 2026 | **The order-map groove stays in the engine but off by default**, and is retested with other listeners | No consistent preference across three tests and five comparisons |
| 17 Nov 2026 | **Listening questions start on a random side** | Test 3: the side always heard first (A) was chosen 7 times out of 8 |
| 17 Nov 2026 | **A second proof loop in boom-bap**, and recorded parts level-matched to the synths they replace (kicks by energy, the rest by loudness) | Hip-hop is half of Phase 1, and drums are where it lives; listening tests are only fair at matched levels |
| 17 Nov 2026 | **TypeScript composer in a worker confirmed; no Rust or WebAssembly for speed** | Step 0.5: over a thousandfold headroom |
| 17 Nov 2026 | **Recorded instruments for chords; the hook keeps a contrasting sound** | Listening test 2: grand piano beat the FM electric piano 3–0; a piano hook over piano chords lost 3–0 to the synth pluck |
| 17 Nov 2026 | **Recorded library: Salamander Drumkit (CC-BY-SA), VCSL percussion, upright, vibraphone and kalimba (CC0)**, 32 MB in all with the piano, committed and credited | All free to redistribute. The drum kit's share-alike covers only its samples, never music made with them |
| 17 Nov 2026 | **No non-commercial or unverifiable sounds** | jRhodes3d (non-commercial) and OpenAIR (expired certificate) were left out; commercial drum-machine recordings too, as their rights are unclear |
| 17 Nov 2026 | **The Salamander Grand Piano (CC-BY 3.0) is the first sampled instrument**, a 17 MB subset committed to the repository and credited | Free to redistribute with credit; recorded properly (Yamaha C5, 16 velocities); fetched per file, so no gigabyte download. Repeatable with `tools/fetch-piano.sh` |
| 17 Nov 2026 | **Listening tests repeat each comparison three times, blind, revealed at the end** | One pass per question couldn't tell a preference from a guess (first test) |
| 17 Nov 2026 | **Sound is judged by blind A/B choices at equal loudness, not by asking for critique** | The author said "I'm not good at critiquing the sound". Choosing between two is easy and reliable, and it is Kumobeat's own premise |
| 17 Nov 2026 | **"Classic house" becomes "Euro house"**, and the sound proof is judged against Stromae tracks | The author listens to Stromae and European music rather than house, and is the first test user. Euro house shares house's foundations, so the engine work is the same |
| 17 Nov 2026 | **Mastering is an offline TypeScript pass; ducking uses gain curves** | Step 0.3: the loudness meter matches ffmpeg, mastering is fast, and both are deterministic and testable in Node |
| 17 Nov 2026 | **Worker timer, 250ms lookahead; no AudioWorklet scheduler** | Step 0.2: timing is sample-accurate whenever sounds are handed over in time, and only page stalls longer than the lookahead cause errors. The audio-thread clock is bursty in Firefox. Responsiveness comes from audio parameters, not a short lookahead |
| 17 Nov 2026 | **Firefox is the development browser.** Chromium only for a fundamental audio benefit, and only once the feature is proven in Firefox. Chrome not used | The author's preference, as in BackgroundGenerator |
| 17 Nov 2026 | **Browser checks use real headless Firefox, not Playwright** | Same approach as BackgroundGenerator; tests the browser actually used, with no extra browser download |
| 17 Nov 2026 | **Free and synthesised sounds only, for now** | No budget for licensed packs. Synthesised drums and bass were already preferred; keys and pads come from free sources with licences that allow redistribution (checked in step 0.4) |
| 17 Nov 2026 | **Tested by the author first, then a group in their early twenties** | Just for the author initially |
| 17 Nov 2026 | **The name is Kumobeat** | *Kumo* (雲, cloud) plus beat: playful, easy to say, Japanese in feel. `kumobeat.com` was unregistered on 17 Nov 2026, and a web search found no music product using the name. A formal trademark search is still to do. Other candidates were Yuragu and Otoyura |
| 17 Nov 2026 | **TypeScript first; Rust and WebAssembly only if Phase 0 shows the need.** Changed from the earlier discussion, which proposed a Rust core from the start | Desktop is the primary device, Web Audio's native nodes do the heavy DSP, iteration is faster, and BackgroundGenerator's code can be shared. The contracts are written so a Rust port stays possible |
| 17 Nov 2026 | **Dig and strip becomes its own phase (2)**, before conductor and landscape | Sampling-as-reduction is central to hip-hop and to the complexity ↔ simplicity idea, and it builds directly on Phase 1 |
| 17 Nov 2026 | **Desktop is the primary device; mobile is secondary** | The user develops, tests and validates on desktop. Mobile matters from Phase 5 (moving) and Phase 7 (devices together) |
| 17 Nov 2026 | **A served web app, not a single local file** | AudioWorklets and samples must be fetched. Any static host works, and a PWA follows for mobile |
| 17 Nov 2026 | **First style families: house (deep, Euro) and hip-hop (boom-bap, lo-fi)** | Loop-based and structurally simple, groove-led so the order map is audible, and the traditions of the target users |
| 17 Nov 2026 | **The toy comes first** | Proves the core loop before the DJ or adaptive running modes, which both build on it |
| 17 Nov 2026 | **The computer proposes first; the user responds** | A blank page asks non-musicians to draw. A toy that's already playing teaches them to respond, which is how hit factories work (writing camp and A&R). The user leads later (Phase 6) |
| 17 Nov 2026 | **One intent bus for every input** | Levers, maps, sensors, the DJ, taste and other devices all write the same curves, so new controls are adapters, not redesigns |
| 17 Nov 2026 | **Symbolic engine with rendered audio, not an AI audio model** | Control, explainability, MIDI output and determinism. Quality comes from instruments and the mix |
| 17 Nov 2026 | **High production standard by default** | In house and hip-hop the sound is half the song, and the users can't fix a muddy mix themselves |
| 17 Nov 2026 | **The order map carries over from BackgroundGenerator** | Correlated irregularity is what made the backgrounds feel organic, and it matches research on human timing and 1/f fluctuation in music |
