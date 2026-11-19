# Kumobeat: Design Plan

What the application is, who it serves and how it should behave. Technical structure is in
[ARCHITECTURE.md](ARCHITECTURE.md). The order of work is in [BUILD_STEPS.md](BUILD_STEPS.md). Settled choices and their
reasons are in [DECISIONS.md](DECISIONS.md).

Status: written 17 November 2026; updated 19 November 2026 for **the drive** (section 5a): the music as a journey
through a colour space, steered, with transitions that slide. Phase 0 is done and Phase 1, the toy, is well under way
([STATUS.md](STATUS.md)). The thinking behind changes of direction is in [DIRECTIONS.md](DIRECTIONS.md).

## 1. Purpose

**Kumobeat** (from *kumo*, 雲, "cloud") is a music maker for people who don't play instruments, in the tradition of the non-musicians who built hip-hop and house
from turntables, samplers and drum machines. The computer proposes music, the user responds, and over time the user
learns to steer, shape and finally lead.

It should make music people would want to play to friends, release or sell, not merely correct music. Three things make
that possible:

1. **Fundamentals at the base.** Rhythm grammars, harmony, voice-leading, classical schemata, form and hit craft, so
   nothing it proposes is unmusical.
2. **Organic irregularity.** The order map from BackgroundGenerator: a smooth random field that sets how strictly each
   moment follows its rules. Correlated (1/f-like) deviation is what makes rhythm and melody feel human rather than
   computed.
3. **Emotional direction.** The user steers energy, mood and tension over time, and the music travels between where it
   is and where it is asked to go.

Production quality is part of the purpose, not polish. In house and hip-hop the sound and the mix are half the song.

## 2. Who it is for, in priority order

| Priority | User | Wants | Success looks like |
|---|---|---|---|
| **1** | **Non-musician makers**: people who love house and hip-hop and would have found a sampler or drum machine in another decade | To make something that sounds good and feels like theirs, without theory | Within ten minutes, a beat they'd play to a friend |
| **2** | **Producers** | Fresh ideas, grooves, chord and hook material they can take over | MIDI and stems that drop into their DAW and save them hours |
| **3** | **Listeners and movers** (later phases) | Music that adapts to what they are doing: running, working, a room of people | Music that follows their pace or mood without them touching anything |

Priority decides conflicts. An interface that suits a first-time user wins over one that suits a producer, provided the
producer's tools remain available when asked for. Each phase must be good enough to release alone.

## 3. Phases

| Phase | Delivers | Audience |
|---|---|---|
| **0. Proofs** | Feasibility and ear tests. A tested-constraints table | Development |
| **1. The toy** | Computer proposes, user responds, then steers. Fifteen styles. The drive: a colour space to travel through, smooth transitions, the colour map and road views, three listening modes. Mood blocks and the timeline. WAV, stems and MIDI | Makers |
| **2. Dig and strip** | Generated "records that never existed" to dig through and chop. Loose/tight. (Strip and enrich moved into Phase 1) | Makers |
| **3. Conductor and landscape** | The landscape view, reusing BackgroundGenerator; drawn routes and emotion curves; other journeys (flight, space). (The colour map and journeys moved into Phase 1) | Makers |
| **4. The DJ** | Sets with an arc, generated bridges, endless mode steered by the room. (Transitions and a DJ listening mode moved into Phase 1) | Makers, listeners |
| **5. Moving** | Mobile. Motion and cadence lock for running, then microphone, then camera | Listeners and movers |
| **6. User leads** | Tap, hum and beatbox input. The step grid opened for editing. Live link to a DAW | Makers, producers |
| **7. Devices together** | Several phones or computers that listen to each other and play together, each knowing its owner's taste | Everyone |
| **8. Voice** | Vocal chops, then a synthesised topline, then the user's own recorded voice | Makers |

The architecture is designed so any phase after 1 can move earlier, and some have (19 Nov): the author's play showed
that steering and smooth change matter more than anything else in the toy, so the core of Phases 2–4 moved into it. **Phase 1 is designed so later phases fit without
rework, but it doesn't build them.**

**Devices.** Desktop is the primary device for development, testing and validation. Mobile is secondary, and becomes
important from Phase 5. Phase 1 must work on a phone, but isn't tuned for one.

## 4. Design principles

1. **Good by default.** Any proposal, at any seed, should sound intentional and well produced. The user is choosing
   between good results.
2. **The computer proposes first.** Nobody faces a blank page. The application opens playing, and the first skill the
   user learns is responding.
3. **Every response is musical and quick.** Tapping along, "that bit!", "again", picking between two. No star ratings
   and no forms.
4. **Depth on request.** A few large controls at first. More are revealed as the user shows they are ready. The step
   grid is always there under the lid.
5. **The user's material is sacred.** What the user keeps, locks, taps or hums is developed, never replaced.
6. **Rules and freedom are both explicit.** Every part follows rules, and the order map says how strictly, moment by
   moment.
7. **One model, many views.** Mood blocks, the landscape and the step grid show the same song. Changing one changes
   the others.
8. **Reproducible.** The same project and seed always give the same music.
9. **Honest previews.** What you hear while steering is what you export.
10. **Private by design.** Sensing, taste and listening data stay on the device unless the user chooses otherwise.

## 5. The experience

### The roles

The computer is the **writing camp**: it produces material quickly and doesn't mind rejection. The user is the
**A&R and the artist**: their reactions decide what survives. This is how hit factories work, and it gives a
non-musician a respected role from the first second.

### The loop

1. **Propose.** The computer plays a short piece (a "sketch") in a style family.
2. **Respond.** The user reacts while it plays.
3. **Adapt.** The next proposal, or the current sketch, changes in response.

### Responses

| Response | Gesture | What it tells the engine |
|---|---|---|
| **Keep** | Button or key | Save this sketch to the user's library; positive signal |
| **Skip** | Button or key | Negative signal; propose something else |
| **Again!** | Button or key | Repeat this bar or phrase now. Marks it as a candidate hook |
| **That bit!** | Tap at the moment | Exactly where the user hears the hook. The most valuable signal |
| **Tap along** | Tap the beat (space bar, pad) | Engagement, and the user's sense of the pulse |
| **More like this** | Button | Narrow: next proposals stay close |
| **Something else** | Button | Widen: next proposals explore |
| **Pick one** | A/B choice | Head-to-head preference ("survival of the catchiest") |
| Quiet signals | None | Listening time, replays, volume up |

**As built (19 Nov).** Play found that responses which *do* something get used and ones which only record an opinion
don't. The toy has: Another one, Keep, Stay here, Record; three reactions (Love; **Samey**, which takes a detour;
**Ugh**, which changes the colour); and a **like dial** drawn as a line on the timeline, which steers as well as
records. Again!, That bit! and five-way reactions were tried and retired. Every response must change the music audibly
as well as teach the taste model.

### The levers (Phase 1)

Three large controls. Each has a large musical effect and none can make the music sound bad.

| Lever | Control | Effect |
|---|---|---|
| **Energy** | Large fader | Density, drum activity, register, brightness, loudness |
| **Mood** | Dark ↔ bright control | Mode, chord colour, borrowed chords, sound palette tint |
| **Build / drop** | Hold to build, release to drop | Hold: risers, filter closing, drums thinning, tension rising. Release: the drop lands on the next downbeat |

**Build / drop was meant to be the signature toy mechanic.** In play (18 Nov) the author didn't reach for it:
"transitions and evolutions are more important." Builds become something the music does by itself on the journey
(mountains), and the signature mechanic becomes steering the drive (section 5a).

**User input is intent, not timing.** Every press is quantised to a musical boundary (a bar line, or a beat that then
becomes the new bar 1), and what is about to happen is counted in on screen. A tap gives a complete, automatic result;
holding gives control. (Step 0.8.)

**Show the future.** When a press takes effect later (on a bar line, or after a build), the screen shows at once what
is coming and when, and the sound acknowledges the press straight away. The author is a visual person; many users
will be. (Step 0.8: the timeline of energy blocks.)

**Every new control is demonstrated before it is handed over, and narrated while it works.** (Step 0.8: without an
example, the author couldn't tell what the build was meant to do.)

Later controls, revealed progressively (Phases 2–3): **strip / enrich** (James Brown ↔ jazz), **loose / tight** (the
order map's range), **cue / cut** a player, **again / new**, and organic controls (2D maps, dials, rollers, a journey
drawn across a landscape).

### Players

Each sketch is played by a small band of virtual players. Phase 1 has five roles:

| Player | Role |
|---|---|
| **Drums** | The groove: kick, snare or clap, hats, percussion |
| **Bass** | The low end, locked to the kick |
| **Chords** | Harmony: stabs, pads, keys, "sampled" loops |
| **Hook** | The memorable riff or melody |
| **Texture** | Ear candy, atmosphere, risers, the recorded-not-computed surface |

Each player can be **locked** (kept exactly) or **re-rolled** (new seed, same role and intent). Locking the drums and
re-rolling the hook is one of the first things a user learns.

### How control grows

| Stage | The user… | Controls they see | Phase |
|---|---|---|---|
| **1. Listen** | Picks and reacts | Responses | 1 |
| **2. Steer** | Directs energy and mood; then drives: where the music goes and how it gets there | The levers; scenery; the colour map and the road (section 5a) | 1 |
| **3. Shape** | Locks, re-rolls, rearranges blocks | Player lanes, mood blocks | 1 |
| **4. Open the lid** | Sees and later edits patterns | Step grid (read-only in Phase 1) | 1, 6 |
| **5. Conduct** | Draws journeys and moves across maps | Organic controls, landscape | 3 |
| **6. Lead** | Starts from their own beat or hum | Gesture input | 6 |

Controls appear when the user has used the stage before them, and can always be shown from a menu. Nothing is locked
away permanently.

## 5a. The drive (added 19 Nov 2026)

The author's picture: "driving down a motorway, OK to start with, but eventually becoming repetitive… what you sort
of want is a change of scenery every now and then: up and over a backroad meander, move from the flat into hills, a
feature like a castle or a lake that changes the feel. Then occasionally you want to get back to the motorway and get
lost in the mindless drive again." And: "I don't fully feel like I'm 'steering', more reacting."

### The colour space

The music always sits at a point in a continuous **colour space**, and moves through it:

| Dimension | From ↔ to | Heard as |
|---|---|---|
| Mood | Dark ↔ bright | Mode, chord colour, the weather |
| Energy | Calm ↔ intense | Drum activity, register, level |
| Density | Sparse ↔ full | How much each player plays |
| Richness | Stripped ↔ rich | James Brown ↔ jazz: one-chord vamp and riff ↔ extended chords, walking bass, busy comping |
| Pattern feel | Straight ↔ broken ↔ half time | The drum and bass pattern itself |
| Tempo | Slower ↔ faster | A few percent around the style's own |
| Warmth | Clean ↔ warm | Tape, saturation, softer tone |
| Space | Dry and close ↔ wide and distant | Room, reverb, stereo |

**Styles** are regions of the space; **places** are named points in it (motorway, backroad, hills, lake, castle; later
city, countryside, coast, night, tunnel). **Simple ↔ complex ↔ simple** is a direction of travel: heading off the
motorway towards something richer builds up; coming back strips down to the groove and the motif, keeping the essence.

### Manoeuvres

How the music gets from one place to another. Each is a defined change of tempo, of each part's level and filtering,
and of harmony, over a number of bars:

| Manoeuvre | Heard as | For |
|---|---|---|
| **Change lanes** | Parts swap one at a time; keys bridged through a shared chord; tempo glides. No seam | Small moves |
| **Slip road** | A long cross-fade (16 bars or more) into somewhere else | Heading somewhere richer or calmer |
| **Tunnel** | Everything muffles and narrows, then bursts out somewhere new | A dramatic change |
| **Turn** | Slow down, the last chord rings, a breath, then a fresh start | Album changes; distant styles |
| **Fade-out** | The track ends; a new one begins | Album mode |

A change of style is a long way to travel, so it uses the longer manoeuvres, never a short cut.

### Listening modes

| Mode | Like | Mostly |
|---|---|---|
| **The drive** | One continuous, shifting piece | Lane changes and slip roads |
| **The set** | A DJ's mix of pieces | Lane changes and tunnels between pieces |
| **The album** | Tracks with endings and new starts | Turns and fade-outs |

Background and foreground listening differ too: a long drive wants gentle, steady change and no jolts (cruise
control); listening closely wants hooks, peaks and surprises.

### Hooks on the journey

Music that keeps you listening: **head, travel, head**, as in jazz. The hook is stated plainly, drifts and develops
with the noise sheet the further the journey goes, and comes back recognisably at landmarks (a return to the
motorway, the chorus after a tunnel). Small catches (an answer, a stab, a fill) are scattered along the way.

### Who drives

The computer drives on **autopilot** (it proposes), and the wheel is always the user's to take (they steer); the
taste model learns the routes they like; later, sensors drive (a runner's pace, a room's noise). The **like dial
becomes a search**: when it rises, the music remembers where it is; when it falls, it moves away, so over minutes it
climbs towards what the listener likes.

### Views of the drive

The same map and journey, seen different ways (section 6): the timeline with scenery marked ahead; a free-form
**colour map** to drag across, the places on it and the music's position and heading; and the **road**, driving into
the music:

| On the road | In the music |
|---|---|
| Road posts passing | The beat: tempo you can see |
| Scenery on the horizon | What's coming, before it arrives ("show the future") |
| Signposts | Section and scenery ahead ("Lake, 4 bars") |
| Steering left and right | Across the colour space |
| Accelerator | Energy and tempo |
| Changing lane | A variation on the same road |
| The radio | The style |
| Weather | Mood: sun bright, rain dark, fog wide and distant |
| Cabin temperature | Warmth |
| Horn, flashing lights | One-off moments: a stab, a fill, a lift |
| An exit | Somewhere richer |
| Mountains, tunnel, countryside, city | A build; a muffled breakdown; mellow and sparse; busy and dense |
| Autopilot, cruise control | The computer proposing; background listening |

The road must stay glanceable and calm, music first and never a game to be played. Other journeys (a dragonfly's
flight, space) can be other views of the same map later, as can scenery built from layers, textures and blends as in
BackgroundGenerator.

## 6. The views

Since 19 Nov the views also include the colour map and the road (section 5a). Built so far: a scrolling timeline of
energy blocks, one per beat, with sections labelled, every pending change marked ahead, reaction badges, the like
line, and a coloured strip for scenery.

### Mood blocks

The song is a row of **mood blocks**, one per section. A block's look summarises its contents:

| Visual | Musical |
|---|---|
| Hue | Mood (cool and dark ↔ warm and bright) |
| Lightness and height | Energy |
| Texture fineness | Density |
| Texture roughness | Looseness (low order) |
| Edge between blocks | Transition: hard edge = cut or drop, soft edge = blend or build |

Blocks can be reordered, duplicated, removed and stretched. Recolouring a block (dragging mood or energy onto it)
re-moods that section without changing its material.

### Under the lid

Opening a block shows the step grid behind its look: a lane per player, with steps, velocities and chord names. In
Phase 1 it is **read-only**, so the user learns what makes the colour they see. Editing arrives in Phase 6.

### The landscape (Phase 3)

The song as terrain, drawn with the BackgroundGenerator engine:

| Visual | Musical |
|---|---|
| Elevation | Energy |
| Warm ↔ cool, light ↔ dark | Mood |
| Turbulence, roughness | Order (looseness and surprise) |
| Layer count and texture | Density |
| Gathering storm, tightening contours | Tension |
| Regions or biomes | Sections |
| A path through it | The timeline |
| One landscape morphing into another | A transition: cut = drop, slow morph = build, a new biome = key change |

The mappings must be consistent and learnable. After ten minutes a user should be able to look at a landscape and
roughly predict how it sounds. Some mappings follow known cross-modal links (higher pitch reads as higher and brighter,
louder reads as bigger, rougher reads as more dissonant). The rest are conventions, kept fixed.

The landscape works both ways: as a picture of the music, and as a controller when the user paints, moves or morphs it.

## 7. Phase 1: the toy

### Style families

A **style family** is a recipe: tempo range, rhythm grammar, harmonic vocabulary, form templates, sound palette, mix
rules and hit-craft weights. The gallery of proposals samples a family with different seeds, as in BackgroundGenerator.

| Family | Tempo | Character |
|---|---|---|
| **Deep house** | 118–124 | Four-on-the-floor, swung off-beat hats, minor 7th and 9th chords, warm sub bass, soft stabs, long builds |
| **Euro house** | 118–126 | Minor-key melancholy over a dance beat, piano and synth stabs, deep bass, Afro-Caribbean percussion touches: the space Stromae works in |
| **Boom-bap** | 84–96 | Swung, behind-the-beat drums, dusty "sampled" jazz and soul chords, round bass, sparse hook |
| **Lo-fi hip-hop** | 70–88 | Lazy swing, extended chords, tape and vinyl surface, soft keys, gentle melodic hooks |

Since extended to fifteen styles in four groups (Dance, Hip-hop, Mellow, Pop & global), including Euro pop, bossa
nova, café jazz and ska, which suit the author's taste. On 19 Nov the newer styles were found to lack carries (fills,
bass approaches, turnarounds, passing chords) and were held too simple by a global "simple chords" rule: each style
gets depth and its own range from stripped back to rich (BUILD_STEPS step 19).

All four are 4/4 in Phase 1. House and hip-hop were chosen because they are loop-based and structurally simple, so the
order map's effect on groove is clearly audible, and because they are the traditions of the target users.

### What a proposal is

A **sketch**: four to six mood blocks (for example intro, groove, lift, drop or hook, breakdown, outro), each 8 or 16
bars, 1½ to 3 minutes in all. It plays as a loop until the user moves on, and can be extended into a full arrangement
when kept.

### Hit craft

Every proposal is checked against hit craft before the user hears it. The engine generates several candidates and plays
the best, with a deliberate share of surprises.

| Rule | Check |
|---|---|
| Hook early | A hook is heard within about 30 seconds |
| Several hooks | At least two distinct memorable elements (for example a riff and a chord stab) |
| Repetition with change | Phrases repeat, with one element changed on the repeat |
| Melodic math | Hook phrases mirror each other in rhythm and length |
| Contrast | Sections differ clearly in energy or density |
| Lift | Energy or tension rises into the hook or drop |
| Surprise in the right place | Surprise follows predictability, and predictability follows uncertainty (Cheung et al., 2019) |
| Clean low end | Kick and bass don't clash. The mix holds up at low volume and on small speakers |
| Contrast of colour | The hook has its own sound, apart from the chords (listening test, 17 Nov 2026: a piano hook over piano chords lost 3 to 0) |
| Head, travel, head | The hook comes back recognisably after it has drifted (section 5a) |
| A catch in the first seconds | The intro is short and opens with a taste of the hook; sections before the first full hook take their shortest length, so it arrives within about 40 seconds (the author: "the intro is a catch and if it's dull you give up") |

### The fundamentals library

The knowledge every player draws on. Phase 1 needs only what house and hip-hop use, but the structure holds the rest.

| Area | Phase 1 | Later |
|---|---|---|
| **Rhythm** | Four-on-the-floor, boom-bap backbeat, swing, ghost notes, fills | Clave and tresillo, half-time, 12/8, Afrobeat polyrhythm, dembow, trap rolls |
| **Harmony** | Scales and modes, chord colour (7ths, 9ths, 11ths), loops, voice-leading | Functional progressions, modulation, tension measured in tonal pitch space |
| **Schemata** | A few galant schemata as loop material (Prinner, Romanesca, Fonte) | The full set, as building blocks for development and bridges |
| **Melody** | Motif, contour, repetition, sequence, call and response | Inversion, augmentation, development across a song |
| **Form** | Loop-based sections, build and drop | Verse–chorus, AABA, 12-bar blues, rondo |

### The order map

As in BackgroundGenerator: a smooth field that sets how strictly each moment follows its rule. At 1 an element is
exact. At 0 it is free. Users set the most free and most ordered values, and the size of the areas. In music the field
spans **time × player** and is read at several scales.

| Element | As order falls |
|---|---|
| Drum timing | Strictly on the grid → pushed and dragged in correlated, human ways |
| Velocity | Even → accented and breathing |
| Ghost notes and fills | None → more, and in less expected places |
| Note choice | Chord tones on strong beats → passing notes, tensions, chromatic approaches |
| Repetition | Exact repeats → varied repeats |
| Sound | Static → filters, saturation and pitch drift |

**The order map in sound (added 17 November 2026).** Listening tests found timing deviations of a few milliseconds
inaudible to the author, but the sameness of identical hits very audible ("almost like the sound sample itself needs a
little bit of noise or variation so it's not quite the same uniform bit with the same end point all the time"). So the
field also drives each note's **tone** (brightness, a few cents of pitch), **decay** (where it ends) and **level**,
smoothly per player, as a player's touch drifts. At 0 every hit is an exact copy; at the default 0.6 they differ by a
few tenths of a decibel and several to tens of milliseconds in length (measured dry). The players also vary bar to bar:
fills at every phrase end, changing hats and ghost notes, a different chord rhythm every fourth bar, approach notes
into chord changes.

**The order map in the tune and in synths (19 Nov).** The tune is played with the same variation as the beat: accents,
pushed notes, grace notes, looser or tighter phrasing, its tone following its touch ("I don't feel I get the
'noise-map' variation coming into them in the same way I get for the background beat"). Classic synth voices take it
naturally: oscillator drift, filter and envelope movement were what made analog synths warm.

Phase 1 shows the order map as the texture of the mood blocks and doesn't expose its controls. They arrive with
**loose / tight** in Phase 2.

### Taste

A simple taste model learns from responses: which families, tempos, swing amounts, chord colours, densities and sounds
the user keeps or skips, and where their "that bit!" taps fall. It shifts later proposals towards the user.

The model is **visible**: a short "learning" note says what it thinks ("you keep swung hats and darker chords"). The
user can clear it. It stays on the device.

Hit craft dominates early. The user's taste takes more weight as responses accumulate. A share of proposals always
explores, so taste never converges on the bland.

### Outputs

| Output | Detail |
|---|---|
| **Mix** | WAV (44.1 or 48kHz, 24-bit), mastered. Default −14 LUFS integrated, true peak no higher than −1 dBTP. A louder club master as an option |
| **Stems** | One WAV per player, post-effects, aligned from bar 1, plus the master |
| **MIDI** | Standard MIDI file, one track per player, tempo and key, section markers, and the intent curves (energy, mood, tension, order, density) as controller lanes on their own track. "As played" (human timing) or "on the grid" |
| **Project** | JSON file that rebuilds the song exactly |
| **Library** | Kept sketches, saved in the browser and exportable |

### Phase 1 acceptance

- The author, as a first-time user, makes and exports a beat they are happy to play to a friend within ten minutes.
- Later, with a group of people in their early twenties: a beat they'd play to a friend within ten minutes, in at least
  three of five sessions.
- In blind tests, listeners prefer the order-map groove to both the strict grid and random jitter.
- The fifth proposal in a session is judged closer to the user's taste than the first.
- Lever changes are heard within one beat. Build/drop always lands on a downbeat.
- No audible glitches during an hour of continuous play on the desktop test machine, in Firefox.
- Exported MIDI opens in a free music program (Ardour or LMMS on Linux) with correct tempo, markers, tracks and
  controller lanes, and passes an automated file check.
- Mastered exports meet the loudness and true-peak targets.
- The same project file always renders the same audio.
- The author steers from one place or style to another and hears it slide, not cut (unless a turn or fade was asked
  for), and can drift the music towards what they like within any style (added 19 Nov).
- Thirty minutes in any listening mode without a gap, a jolt or the feeling of sameness (added 19 Nov).

## 8. Later phases

### Phase 2: dig and strip

- **Source records.** The engine generates rich, complex pieces that never existed (modal jazz, 70s soul, baroque
  strings, Ethio-jazz, ABBA-style orchestral pop), processed to sound found: tape, vinyl, room, filtering.
- **Digging.** The user flips through crates of them. Rare finds are part of the game.
- **Chopping.** The user grabs and loops the bits that catch their ear. The engine builds a track on top.
- **Strip / enrich.** From everything playing rich parts down to the essential rhythm of each part (jazz → James Brown),
  and back.
- **Loose / tight** exposes the order map's range.
- More families: trap, garage, disco, Afrobeats, indie.

Sampling is reduction, and generated sources avoid the copyright problems of real samples.

### Phase 3: conductor and landscape

- Organic controls: 2D mood maps, dials, rollers, and a journey drawn across a map.
- The landscape view (section 6), built on BackgroundGenerator's noise, field, palette and rendering code.
- Morphing from one landscape to another as transitions.
- Emotion curves drawn over time: energy, mood and tension.

### Phase 4: the DJ

- **Sets:** several pieces arranged as an arc (warm-up, build, peak, release).
- **DJ craft:** compatible keys, tempo bridging, transitions on phrase boundaries, a vocabulary of blend, cut, filter
  swap, echo-out and bass swap.
- **Things a human DJ can't do:** generate the bridge between two tracks, swap stems instead of stereo mixes, morph one
  track into the next.
- **Endless mode:** a set that never runs out, steered by mood, pace or the room.

### Phase 5: moving

Music that follows (matches the user's state) or leads (pulls gently towards a target):

| Input | Reads | Use |
|---|---|---|
| **Motion** (phone, watch) | Step cadence, intensity | Tempo lock for running, energy, drops timed to a stride |
| **Heart rate** (wearable) | Exertion | Energy and tension; push or calm-down modes |
| **Microphone** | Noise level and spectrum, claps | Mix around the noise; react to claps; read the room |
| **Camera** | Movement, head-nods, dancing | "Is this landing?" |
| **Context** | Time of day, activity | Starting mood |

Running is the lead case: lock to the runner's cadence (or half or double it), or raise the pace a few beats per minute
at a time towards a target.

All sensing is opt-in per sensor, processed on the device, and never stored.

### Phase 6: user leads

- Tap pads, beatbox (transcribed to drums), hum (transcribed to a motif), play a few keys.
- The engine develops the user's material: harmonises, varies, moves it to other players, builds the hook from it.
  It never replaces it.
- The user's own timing survives where the order map is low and snaps to the grid where it is high.
- The step grid becomes editable.
- Live link to a DAW: playing into a producer's own sounds in real time.

### Phase 7: devices together

Phones and computers that listen and respond to each other:

- **Networked mode.** Devices join a session, share one clock and one intent bus, and each plays some roles. One holds
  the DJ token and leads the arc. Each brings its owner's taste, so two people's devices negotiate a shared style.
- **Acoustic mode.** A device listens through its microphone, follows the tempo and key of whatever is playing (another
  device, a band, a record) and plays along. Harder, but closer to the "listen and respond" idea.
- **Taste meeting taste.** A device that knows its owner likes darker, looser grooves plays that way within the group,
  as a session musician brings a personal style to a band.

### Phase 8: voice

Hits are mostly vocal-led, and Phases 1–7 aren't. In order:

1. **A voice without words.** A synthesised singing voice (ooh, aah, mm, la) as a tune instrument and as a choir pad,
   built from a source and vocal-tract filters, with the order map giving it vibrato, scoops and breath. Free of
   licences and words, and could come forward into Phase 1 as one more tune instrument.
2. **Vocal chops**, idiomatic in house and hip-hop, from the synthesised voice.
3. **A vocoder or talk-box lead**: a robot voice singing syllables, a style of its own.
4. **Words.** Singing synthesis with lyrics (open-source singing synthesisers exist, with licences to check), and
   writing the words, which raises its own questions of quality and similarity.
5. **The user's own voice** recorded over the track.

## 9. Commercial direction

Until Phase 8, the music is instrumental. That points to markets where instrumentals sell:

- **Beats for artists.** Hip-hop and R&B producers sell or lease beats to rappers and singers.
- **Playlists:** house, lo-fi and ambient instrumentals.
- **Library and sync music** for video, games and ads, which is chosen by mood. This suits the emotion map.
- **Users' own releases.**

Every melody and hook is checked for close similarity to known songs before export (a later step; style can't be
copyrighted, but melodies can).

## 10. Out of scope for now

- Lyrics and vocals until Phase 8.
- Time signatures other than 4/4 until fixed families need them.
- Real-world sampling of copyrighted records.
- Accounts, sharing and any server, until devices together (Phase 7) needs one.
- AI audio generation models as the sound source. The engine is symbolic, and quality comes from instruments and the
  mix. A model may be explored later as a renderer, as an option.

## 11. Risks

| Risk | Effect | Response |
|---|---|---|
| Generated music sounds generic | Nobody keeps it | User material at the centre, the order map, dug sources, exploration budget, ear tests from Phase 0 |
| Sound quality falls short | Sounds like a 1990s MIDI file | Phase 0 sound proof against reference tracks; careful synthesis and the best free sounds; mix rules per family |
| The emotion-to-music mapping feels arbitrary | Levers seem to do random things | A tuning lab for auditioning mappings side by side; fixed conventions |
| Taste model converges on bland | Proposals get duller | Exploration budget; hit craft keeps a floor |
| Timing glitches in the browser | Breaks the instrument feel | Phase 0 timing proof; generate ahead, commit late |
| Sample licensing | Can't ship sounds | Licence audit in Phase 0; synthesised drums and bass where possible |
| Melodic similarity to existing songs | Legal exposure | Similarity check before export |
| Users don't learn to respond | Toy stays shallow | Test the response loop with real non-musicians at the end of Phase 1 |

## 12. Questions still open

- **Voice, words and the noise sheet (to discuss, raised 19 Nov).** The author's nagging thought: "voice-based music
  naturally brings in a lot of the dynamics and flows and noise-randomness we're looking to develop", so the noise
  sheet might apply to a voice and to words in some way. The wordless voice comes in step 24; how far this goes
  (phrasing, syllables, words, the way a singer bends a line) is for discussion once it can be heard.
- Whether the similarity check uses a melody database, and which.
- For devices together: the signalling route (a small server, or pairing by QR code on the local network).
