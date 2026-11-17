# Build and drop (step 0.8)

17 November 2026. Try it: `npm run dev`, then http://localhost:5180/lab/drop.html in Firefox. Press **Start**, then
hold the big button (or the space bar) and let go.

## How it behaves

| Moment | What happens | How quickly |
|---|---|---|
| **Hold** | A high-pass filter starts thinning the whole mix from the bottom up, and a noise riser starts climbing | At once (audio parameters, no waiting for the scheduler) |
| | A clap roll joins the groove on quarter notes, replacing its own clap | From the next beat not already handed to the audio clock |
| **Keep holding** | Layers leave a bar at a time (bass and shaker, then kick and hats); the roll doubles in speed each bar (quarters, 8ths, 16ths, 32nds) and gets louder | Full intensity after 4 bars, then it waits there |
| **Let go** | The drop is placed on the next bar line not yet handed over; the half-beat before it goes silent (the gap) | Within a bar of letting go; one bar later if the next bar line is too close for the gap |
| **The drop** | Filter back open, riser gone, a crash, a kick and a falling sub boom, then the full section with the hook | Exactly on the downbeat |

Pure timing logic is in `src/engine/build-drop.ts` (unit-tested); the page is `lab/drop.ts`.

## Checks

`npm run check:drop` plays, holds for about two bars, lets go, and checks what was scheduled:

| Check | Result |
|---|---|
| Drop on a downbeat | Yes (bar 5) |
| Within a bar of letting go | 1.5 s after release; a bar is 1.97 s |
| Nothing scheduled in the gap | 0 actions |
| Impact exactly on the drop | 0.00 ms from the downbeat |
| The build starts on a beat | Yes |
| The build rolls; the kick plays early and stops halfway | 27 roll hits; 8 kicks before halfway, none after |
| The full section plays after the drop | Yes |

## First try (17 November 2026)

The author: *"It just seems to break into the loop, but doesn't gel at the start. I'm not sure what I'm supposed to
be hearing."* Two causes, both fixed:

- **It cut rather than built.** Pressing removed the bass, hats and shaker at once, mid-beat, and started a roll. Now
  the build begins on the next beat and takes layers away one bar at a time (bar 1: the roll joins the full groove;
  bar 2: bass and shaker leave; bars 3–4: the drums leave, leaving piano, roll and riser). Playback also starts with a
  two-bar intro rather than the full groove.
- **Nothing said what to listen for.** The page now explains the four stages, narrates what is happening as it plays,
  and has a **Hear an example** button that plays an intro, a groove, a full four-bar build and the drop by itself.

**Lesson for the toy:** a new control needs a demonstration before the user tries it, and narration while it works.

## Still to judge by hand

**Does it feel satisfying?** In particular: is waiting for the next bar line after letting go right, or would the
drop feel better on the next beat? Is four bars the right length to full intensity? Is the gap too long or short?
