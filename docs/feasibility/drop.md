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
| Build starts on a bar line | Yes |
| Letting go drops on the next beat, within a beat and a half | 0.64 s after letting go |
| A tap starts on a bar line and drops by itself after a full four-bar build | Yes |
| The drop restarts the bar count | Yes |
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

## Second try

The author: *"The start still seems like a mis-cut-in. The end drop feels a bit late. As a user, I'm not sure I have
the timing to get the start point right."* The design was asking a non-musician to time things. Now the system does:

- **The build always begins on a bar line**, whenever the button is pressed, with the filter and riser starting there
  too. The screen counts it in ("Build starts in 3…").
- **A tap needs no timing at all:** it plays a whole four-bar build and drops at its height by itself. Holding is for
  choosing the length.
- **The drop comes quicker:** by default on the next beat, which becomes the new bar 1 (the bar count restarts at
  each drop), within a beat and a half of letting go (0.64 s in the check, against 1.5 s before). "Next bar" remains
  as an option. The screen counts the drop in.

**Lesson for the toy:** user input is intent, not timing. Every press is quantised to a musical boundary, and what is
about to happen is counted in on screen.

## Third try: a bug, and a picture

The author: *"If I just tap once it feels like I have a long delay, then a very short pause, then drop. The press and
hold works better. I'm more of a visual person than an aural person… I press. I wait. And then the sound changes."*

- **A bug explained the tap.** Letting go cleared the record of where the build began, so after a tap the build never
  played: four bars of plain groove, the gap, then the drop. Holding also let the groove back in for up to a beat
  before the gap. The automated check had only tested *when* the drop landed, not *what played before it*; it now
  checks that the build plays right up to the gap, with every stage of the roll, for both a hold and a tap.
- **Taps are quicker:** a tap now plays a two-bar build (all four stages, twice as fast).
- **A press is heard at once:** a faint riser begins the moment the button goes down; the arrangement still changes on
  the bar line.
- **A press is seen at once: the timeline.** A scrolling strip of blocks, one per beat, with the playhead fixed near the
  left. Height is energy; colour heats from blue (groove) through violet to pink (build) to orange (the drop, the
  tallest). Pressing paints the coming build into the future straight away, with a BUILD marker on its bar line and,
  once known, a DROP marker. Bar numbers restart at each drop. This is the first working sketch of the mood blocks
  view (DESIGN_PLAN section 6).

![The timeline: groove; just after pressing; just after a tap](images/drop-timeline.png)

**Lesson for the toy:** show the future. If a press takes effect later, the screen must show at once what is coming and
when, and the sound should acknowledge it straight away.

## Still to judge by hand

**Does it feel satisfying?** In particular: is waiting for the next bar line after letting go right, or would the
drop feel better on the next beat? Is four bars the right length to full intensity? Is the gap too long or short?
