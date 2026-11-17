# What Phase 0 taught us

Phase 0 proved the risky parts before building the toy (17 November 2026). Details are in the files linked below;
this page is the summary to carry into Phase 1.

## The technology works

| Question | Answer | Detail |
|---|---|---|
| Can a browser keep time? | Yes: sample-accurate whenever sounds are handed over in time. A worker timer and 250 ms lookahead absorb page stalls; a 10-minute soak was clean (a one-hour play test of the full mix is running) | [timing.md](timing.md) |
| Can it sound produced? | The mixing, mastering and analysis chain meets commercial loudness, peak and balance targets. Sound sources were the weak point, fixed by recordings where they suit the style | [sound.md](sound.md) |
| Can a composer keep up? | Easily: under 1 ms per bar, more than a thousandfold headroom, in TypeScript in a worker | [composer.md](composer.md) |
| Can it hand music to producers? | Yes: MIDI with named tracks, markers and intent curves, checked by two independent readers | [midi.md](midi.md) |
| Is build and drop satisfying? | After three rounds of the author's feedback: "that works better" | [drop.md](drop.md) |

## What the listening tests said (one listener, so far)

| Finding | Evidence |
|---|---|
| **Recorded instruments win where the synth was weak.** "Telephone music" was largely the synthesised keys | Grand piano over FM electric piano, 3–0 |
| **But not everywhere.** Each style keeps the sources that suit it | Synthesised percussion over recorded in house, 3–0 |
| **The hook needs its own colour,** apart from the chords | Synth pluck over a piano hook above piano chords, 3–0 |
| **This listener likes it simple and direct** | Block chords over a riff (twice), simple over rich harmony |
| **The order-map groove made no consistent difference** at the amounts tried | Five comparisons in three tests, no consistent preference |
| **Mix polish and warmth didn't help** | First test |

## How to run listening tests

- Compare two versions at **equal loudness** (both mastered to −14 LUFS), and with each recorded part
  **level-matched** to the part it replaces.
- Ask each comparison **three times**, shuffled, sides at random, and reveal nothing until the end. One pass can't
  tell a preference from a guess.
- **Start each question on a random side.** The version heard first won 7 of 8 times in test 3.
- Ask people to **choose, not to describe**. "I'm not good at critiquing the sound" is the normal case.

## Design rules learned from the author

1. **User input is intent, not timing.** Every press snaps to a musical boundary; a tap gives a complete result,
   holding gives control.
2. **Show the future.** When a press takes effect later, the screen shows at once what's coming and when, and the
   sound acknowledges the press straight away. Many users, like the author, are visual first.
3. **Demonstrate, then narrate.** Every control is shown working before it's handed over, and explained while it
   works.
4. **Build, don't cut.** Changes arrive in layers on musical boundaries, never all at once mid-bar.

## Still open

- The author's by-hand checks: the timing lab by ear, a background tab, opening the MIDI file in LMMS.
- Tests with other listeners (the 20-year-olds): the groove, the boom-bap kit, and whether the author's taste for
  simplicity is shared.
- Gaps in the sound library: an electric piano, real room reverbs, strings.
