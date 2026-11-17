# Build and drop (step 0.8)

17 November 2026. Try it: `npm run dev`, then http://localhost:5180/lab/drop.html in Firefox. Press **Start**, then
hold the big button (or the space bar) and let go.

## How it behaves

| Moment | What happens | How quickly |
|---|---|---|
| **Hold** | A high-pass filter starts thinning the whole mix from the bottom up, and a noise riser starts climbing | At once (audio parameters, no waiting for the scheduler) |
| | Bass, hats and shaker fall away; the keys carry on; a clap roll begins on quarter notes | From the first 16th not already handed to the audio clock (at most 250 ms) |
| **Keep holding** | The roll doubles in speed each bar (quarters, 8ths, 16ths, 32nds) and gets louder; the kick stops halfway | Full intensity after 4 bars, then it waits there |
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
| The build rolls, and its kick stops halfway | 12 roll hits (quarters then 8ths), no late kicks |
| The full section plays after the drop | Yes |

## Still to judge by hand

**Does it feel satisfying?** In particular: is waiting for the next bar line after letting go right, or would the
drop feel better on the next beat? Is four bars the right length to full intensity? Is the gap too long or short?
