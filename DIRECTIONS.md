# Kumobeat: thoughts and directions

A living record of the ideas behind Kumobeat and where they are heading: the threads of thinking, in the author's own
words where possible, what has been tried, and what might come next. It keeps the "why" and the "where next" that
the other documents don't:

| Document | Holds |
|---|---|
| [STATUS.md](STATUS.md) | Where the build is today: how to run it, the controls, the gaps, the next steps |
| **DIRECTIONS.md** (this) | The thinking: ideas, metaphors, observations from listening, directions still open |
| [DESIGN_PLAN.md](DESIGN_PLAN.md) | The plan as written on 17 Nov: purpose, phases, principles, experience |
| [DECISIONS.md](DECISIONS.md) | Choices that are settled, and why |
| [BUILD_STEPS.md](BUILD_STEPS.md) | The step list, each with its check |

Add to it whenever a conversation opens a new idea or changes the direction of one: a dated line under the thread,
and a line in the log at the end.

---

## Where it started (17 Nov 2026)

Something that makes music for non-musicians, "exactly the people who then found hip-hop and other non-musician ways
to make music", aimed at music people would buy "because it sounds good or new or fresh". The first ideas, all still
in play:

- **Hit-factory craft meets the classics:** the hook-writing of modern pop studios, what ABBA did, and borrowing from
  classical music, all on top of real fundamentals (rhythm, theory, harmony).
- **The random sheet** from the BackgroundGenerator project: a 0–1 field in 2D mixing regularity and irregularity so
  things become organic. Here it became the order map in sound.
- **Complexity to simplicity:** build something complex (modern jazz), then strip it back (James Brown) and find the
  flow.
- **An emotional journey** as a map the user steers, rather than playing instruments; the structure shown as a
  visual "background landscape" you move or evolve across.
- **The computer proposes, the user responds:** a musical toy rather than a blank page ("on a white piece of paper
  you're asking them to draw"). The user leads later.
- **Organic controls:** "sliders, 2D maps, dials, rollers, directing a journey across a map", more conductor than
  sequencer, starting simple and exposing more later.
- **Sensing:** music that sees, hears or feels the person, such as a running rhythm that matches your pace.
- **The DJ:** music as a set of pieces with an ebb and flow of energy, not a single piece.
- **Devices together:** phones that listen and harmonise with each other, knowing what their owners like.
- **MIDI out,** so a producer can take over.

The design plan turned these into phases (toy, dig and strip, conductor and landscape, DJ, moving, user leads,
devices together, voice). Phase 1, the toy, is what is being built.

---

## Threads in development

### 1. Variation: the random sheet in sound

- 17 Nov: "too much of the same sounds… almost like the sound sample itself needs a little bit of noise or
  variation so it's not quite the same uniform bit with the same end point all the time."
- After the order map went into every hit: "way way better… much more natural and flowing… starting to sound like
  real music and not telephone music." "The variation is absolutely key… exact sounds like plastic cookie cutter
  stuff, the variation and looseness gives it a real vibe." Prefers it at 0.7 or more.
- 19 Nov: the tune didn't have it: "I don't feel I get the 'noise-map' variation coming into them in the same way I
  get for the background beat." The tune is now played with accents, pushed notes, grace notes and its tone
  following its touch.
- **The lesson:** variation works at every scale, from each hit (tone, length, level, timing) to each phrase (the
  tune never quite the same twice) to the whole piece (chapters and scenery). The author hears its absence as
  sameness long before naming it.
- **Open:** variation in the arrangement over long stretches (which parts play, how dense), and the chords played
  with the same looseness as the tune.

### 2. Steering, not reacting: the journey

The newest and most important direction (19 Nov).

- "I'm starting to get to the point where I want to play with the 'colour' more. I don't fully feel like I'm
  'steering', more reacting."
- **Colour** is "the mood, harmony and a little bit timing and adjusting the basic pattern itself occasionally."
- **The motorway picture:** "driving down a motorway, OK to start with, but eventually becoming repetitive: passing
  cars, passing cars, and the same fields. What you sort of want is a change of scenery every now and then: up and
  over a backroad meander, move from the flat into hills, a feature like a castle or a lake that changes the feel.
  Then occasionally you want to get back to the motorway and get lost in the mindless drive again."
- Euro pop, heard while writing that, "has more of that sense of movement and journey."
- **Built (19 Nov):** scenery. Each chapter of a piece is the motorway or a short detour (backroad, hills, lake,
  castle) that changes mood, harmony, tempo and sometimes the drum pattern, then comes back. The dial sets how
  restless the journey is; any scene can be asked for by name; the timeline shows a coloured strip ahead.
- **This joins up with the 17 Nov ideas:** the emotional journey as a map, the landscape view, directing a journey
  across a map, the DJ's ebb and flow. Scenery is the first time the user steers where the music goes rather than
  how it sounds right now.
- 19 Nov, afternoon: the bigger thing "is the blending and transitions. Even changing style from one thing to another
  needs the transitions and style blending to be smoother, but there are also other forms of fade out and in. So
  sometimes this is a car changing lanes, and other times it is more like making a right turn at an intersection,
  where one thing comes to a halt, then it starts again with something else." Three ways to listen: "a continuous
  shifting piece, or pieces that transition into each other (à la DJ), or more like album tracks which have
  fade-outs and then new starts."
- The colour map: "more free form than the buttons and sliders (I'm not much using the sliders currently)", and the
  background-image maker's "textures, layers and blends" as a visual interpretation of the controls, perhaps of the
  music too.
- **Driving into a scene,** like a 3D driving game: "steer in a direction, change tempo, switch lane, select a channel
  on the radio, head off the motorway (to something more complex or richer), change weather or interior cabin
  temperature, press a horn or flash lights, go up into mountains, descend through a tunnel, mellow countryside, or
  bustly city." Not necessarily a car ("space travel or flight of a dragonfly?"), but driving brings signposts and
  "the beat of road-posts along the road."
- **Agreed (19 Nov):** this is the direction. It became milestone C, the drive (BUILD_STEPS steps 18–27; DESIGN_PLAN
  section 5a; ARCHITECTURE sections 7a and 13a): a continuous colour space with places, a journey with drivers,
  manoeuvres for transitions, three listening modes, and the timeline, a colour map and a road as views of one map.
- 19 Nov, night: transitions "way way better", but changing scenery "I feel like I lose the hook… like it's switching
  to a different piece of music completely… I'm expecting continuation with variations, e.g. making it richer or
  variations on the main theme that may move to a different place, but I want to feel like I haven't changed cars."
  **Done:** the piece's theme now carries through every chapter and scene (developed, never replaced), and every
  detour passes through the hook. The principle: scenery changes the surroundings, not the car.
- 19 Nov, night: "within a style we probably need to keep the tempo, but allow for tempo switching between styles/tracks." Scenery changes the surroundings, not the speed of the car either.
- **Directions to explore:**
  - *See the road ahead:* the timeline as a landscape, with the motorway, hills and the lake drawn as you approach
    them, not just a coloured strip. "I think of these things like a picture or visually."
  - *Plan a route:* lay out the next few scenes (motorway, backroad, lake, back) and let the music drive it; later,
    draw it on a map. This is the conductor and landscape phase arriving early, in a small form.
  - *More kinds of scenery:* a town (busy, bright, many voices), night (sparse and dark), the coast (open and
    swaying), a tunnel (filtered, then bursting out). Ask the author which places music should have.
  - *Scenery that changes the instruments,* not only the colour: a lake played on harp, a castle on horns.
  - *Why Euro pop journeys well:* verse, pre-chorus and chorus with a break, and the Andalusian cadence pulling
    forward. Worth studying and lending to the other styles.
  - *The motorway itself:* a mode for long background listening ("slightly on dislike I got more variation, which
    was actually better for more background type music"): a long drive with gentle scenery and no surprises.

### 2a. Simple, complex, simple

- From the first conversation: "building something complex (e.g. modern jazz) but then stripping back (James Brown)
  and finding that flow." On 19 Nov: "that's something we need to allow to happen."
- **Measured (25 Nov):** the way out works (5.6 layers to 9.3, the fullest section late in 80% of pieces); the way back is a formula (a
  breakdown is always chords and tune), and nothing asks which part is strongest, which was the James Brown idea. See 17.
- **Now:** a dimension of the colour space (richness). Heading off the motorway builds up; coming back strips down to
  the groove and motif. Every style needs the full range (step 19), which also answers the newer styles' "very simple
  chords" and missing carries (fills, bass approaches, turnarounds, passing chords).

### 3. Responses that act, and seeing your signal

- 18 Nov: "the tuning or adapting to taste feels a bit like a market research video dial… seeing that and
  visualising the music would make this easier." "The dial should be visibly shifting a 'like' line, so the user
  can see that they are giving a signal." Emoticons "to indicate more than just like or dislike", but made
  distinctive: faces were "difficult to separate out".
- 19 Nov, after playing: Samey was "the major complaint"; Love and Groove rarely pressed; Calm and Wrong never ("it's
  almost more about the feeling being 'off' than being wrong"). The dial should drift back to the middle when left
  alone, "with perhaps that added bias for the 'dislike' change unless you're in love it."
- **Built:** a like line on the timeline; three reactions (Love; Samey, which takes a detour; Off, which changes the
  colour); a dial that steers and drifts back.
- **The lesson:** controls that *do* something get used; controls that only record an opinion don't. Every response
  should change the music audibly as well as teach the taste model.
- 19 Nov, afternoon: "I wouldn't use 'Off' for the button name (it would mean Off/On), more 'Ughh'." A scenery press
  needs "a visual clue that my click has been recognised" because the change can be delayed. Ska and bossa nova
  couldn't be drifted "towards something I like", though "over time it can definitely get better."
- **Next:** Ugh; buttons that light and count down; the dial as a search that climbs towards what you like (step 27).
- **Open:** should Samey's strength grow if it's pressed again soon?

### 4. Transitions and evolution, over build and drop

- 17 Nov: "the transitions between styles is quite harsh."
- 18 Nov: "Build and drop isn't something I find myself using. Transitions and evolutions are more important." "The
  songs all have the same structure." After the morph rework: "more flow but it's still not a seamless blend… OK for
  now."
- **Built:** eight-bar morphs with one gliding tempo; chapters that change each time round; varied song shapes;
  scenery.
- **Open:** morphs that bridge keys (two pieces in distant keys still overlap for a few bars); the evolution choosing
  its own builds and breakdowns; a truly seamless blend.

### 5. Natural sounds, freely licensed

- Grand piano beat the electric piano 3–0; "the plinky piano gets to me"; "still really like the more natural
  sounds." Sensitive to low-end distortion and boom on headphones.
- 18 Nov: "It surprises me that nothing is available" (open-source instruments). Most free instruments forbid
  redistribution; Versilian's VSCO 2 CE and VCSL are public domain and have become the main source.
- 19 Nov: "the hook sounds… starting to get a bit grating"; "we need more hook sounds." Now fourteen tune
  instruments, several per style, one per piece.
- 19 Nov, afternoon: "the hook seems too loud or too quiet at times." A hook rider will keep it balanced. And "can
  we find some classic synthesizer sounds too… how synthesized sounds would feel with the random noise-sheet idea, or
  if they blend." They should blend well: analog warmth was drift, and synths can change continuously along the
  journey (step 24).
- 19 Nov, evening: "I don't like plinky or squeaky instruments too much": the glockenspiel, ocarina, harmonica and the
  soft synth pluck. They now come up rarely. The instrument matters as much as the style.
- **Open:** nylon guitar and electric piano (leads: FluidR3 and MuseScore General sound fonts from Linux music
  software, believed MIT, licence to verify); string sections, oboe and French horn from VSCO; real room reverbs.

### 6. Taste: simple, European, mellow

- Listens to Stromae and European music rather than house, so "classic house" became Euro house and Euro pop was
  added. Likes "mellow and bossa nova and what would be known as 'café music'"; ska "would be cool."
- Simple and direct: block chords, simple progressions. A catchy start: "the intro is a catch and if it's dull you
  give up."
- Dance and hip-hop felt more varied than the mellow and pop styles (19 Nov); some styles "a bit rushed" (bossa
  nova, café jazz and ska slowed).
- **Built:** a taste model that learns from responses and says what it thinks; proposals that are the best of six by
  a hit-craft critic and taste.
- **Open:** does the critic pick better pieces to the ear? Does the taste note ring true?

### 5a. Starts

- 19 Nov, evening: "the long term play feels like it gets better while the immediate start point can leave the music
  feeling off, but then slowly getting back on track over time" — after Play, after a new piece or style, and after a
  scenery change.
- **Done:** blends enter the new piece at a strong section; the hook rider settles at once.
- **Next:** manoeuvres (step 21) so a change of scenery slides in rather than switching everything in one bar; and
  "start strong" as a rule for every beginning: the first bars of anything new are its most characteristic.
- **Open:** whether starting from silence wants a fuller intro (the intro is a taste of the hook, chords and tune
  only).

### 6a. Hooks and catches: music that keeps you listening

- 19 Nov: "keep an eye on the hooks and catches. It should be music that keeps you listening, which is where the
  random noise-sheet really helps. It's not just repetition but can drift and be more organic, but then come back to
  motifs."
- **Direction:** head, travel, head. State the hook, let it drift further the longer the journey goes, bring it back
  recognisably at landmarks; scatter small catches along the way (step 23).

### 6b. A voice that sings

- 19 Nov: "how easy or difficult would it be to take a synthesized voice and make it sing?"
- 19 Nov: "voice-based music naturally brings in a lot of the dynamics and flows and noise-randomness we're looking to
  develop, so I have a nagging thought that we might be able to apply it to a voice and words in some way."
  **To discuss** once the wordless voice can be heard: a singer's phrasing (scoops, falls, breath, vibrato that
  grows on long notes, pushing and laying back) may be the clearest model of the noise sheet in music, and could
  shape the instruments as well as a voice. Words would follow the same flow.
- **Decided:** the wordless voice is part of step 24.
- **Thinking:** a wordless voice (ooh, aah, mm) is quite easy and could come early as a tune instrument or choir; a
  vocoder-style robot voice is moderate; intelligible sung words are hard and a project of their own. See DESIGN_PLAN
  section 8, Phase 8.
- 19 Nov (evening): "add the classic synth voices and the wordless voice… using ideas about voices and how voices are
  shaped for singing to provide ways of altering the sound of other instruments."
  **Built (step 24):** the composer now marks how each tune note is sung: a scoop up into a leap, a slide from a
  joined neighbour, a vibrato that waits then grows on held notes, a swell on long ones, a fall at a phrase's end, and
  a syllable per section (darker music on ooh, mm, doo; brighter on aah, la). Plain the first time the tune is heard,
  freer later and with richness. The voice sings it; so do the synth leads, the talk box (a synth through a mouth),
  and the recorded clarinet, violin, flute, sax, horns, harmonica and ocarina. Struck instruments play as before.
  **Next to discuss:** whether the phrasing should be steerable (a "sung ↔ played" lever, or part of feel), and the
  same flow applied to words.

### 7. Visual first

- "I'm more of a visual person than an aural person… I press. I wait. And then the sound changes." The timeline
  (blocks per beat, everything asked for marked ahead) made build and drop make sense; the like line made the signal
  visible; the scenery strip shows the journey ahead.
- **Direction:** the timeline grows towards the landscape view of the plan: mood blocks, then scenery pictures,
  then a map you can steer across.

### 8. Background music versus foreground music

- An emerging distinction (19 Nov): sometimes the author wants music to listen to, sometimes music to have on. The
  dial slightly low, with more gentle change, suited background listening.
- **Open:** a way to say which you want (a background mode, or the dial's rest point), and what each should do:
  background wants gentle, steady change and no jolts; foreground wants hooks, peaks and surprises.

### 9. The four humours, the elements, and a photo to a style (19–20 Nov)

- The author: "the four humours (let's see how you take that)". They sit on two axes, hot ↔ cold and wet ↔ dry, and
  turned 45° they are the psychologists' map of emotion: pleasant ↔ unpleasant against excited ↔ calm, which is the
  colour map's mood × energy. So they are old names for its corners: **sanguine** (bright, intense: air, spring),
  **choleric** (dark, intense: fire, summer), **melancholic** (dark, calm: earth, autumn), **phlegmatic** (bright,
  calm: water, winter). Drawn on the map's corners (20 Nov).
- **The elements as a palette:** "the 'air' idea (more space/ethereal) and earth (grungy) could help create a bigger
  palette". Built as two dimensions, space and grit, with an Earth ↔ Air lever and the places Clouds and Quarry; the
  lake is water. Fire is still to find (energy and brightness may already be it).
- **Still to come from the humours:** the road view's regions named by them and scenery by element; an album that goes
  round the wheel (spring, summer, autumn, winter); a DJ set that keeps the blend balanced (eucrasia) so it never
  stays in one corner too long.
- **A photo to a style** (the longer-term aim): read a photo's palette, brightness, colour temperature, saturation and
  busyness into the colour space (mood, warmth, energy, space), and the nearest styles fall out; then, if colour alone
  is shallow, a small local image model (CLIP, in the browser) to tell a sunset from a fire. No photo leaves the
  machine. Later, a set of holiday photos becomes an album. Step 34.

### 10. The voice's lessons, borrowed by everything (19–20 Nov)

- **Consonants are rhythm.** "The voice isn't just setting a pitch, but it also adds rhythmic elements (letter t's,
  d's and k's)." Built: held vowels, a syllable a note, scat (which re-rhythms the tune and adds ghost notes), and the
  same consonants as tonguing on winds and horns, the bite of a bow, a click of a synth's filter, the guitar's dead
  "chk" and palm mute. "Definitely adding something."
- **Around the top line:** "singers sometimes carry a tune that runs over the melody, counterpointing it… harmonies
  and backing singers… a pseudo-echo… mini-fills by other instruments (the horns pick out accents or moments)". Built
  as the arrangement (step 30).
- **With the beat, not across it:** "slurring the lead across the rhythm sounds lazy. A vocalist would try to hit and
  emphasise or phrase with the beat". In the sharp-beat styles the tune is now detached and accented with the beat;
  ska "definitely better, more like a vocal singer". Horns likewise: "more punch and brass… more bip", not sliding
  like a violin.
- **Structured randomness everywhere:** the author checked whether choices used the noise map ("randomness with a
  structure") or pure random. They now use both: the noise map's lean over phrases, a seeded coin toss on top. "We
  can overlay pure random on top of a noise-map to get a mixed approach."
- **Next to discuss:** a sung ↔ played lever; words; the jazz styles' scat on instruments.

### 11. Purpose, silence, words, and the stack complete (20 Nov)

- **A song with a purpose:** Motown "lacked the melodic side: there's often something of a plaintive crying out for
  help or offering support… so they feel like they have a purpose, not just music for the sake of music". Built as a
  plaintive line (a leap up to the long top note, a sigh down), held, and answered by the group.
- **Crooners and call and response:** "the lead holds the note and sound which feels like it is then followed by the
  rhythm… a sort of call-and-response idea from crooners… Sinatra or Dean Martin, but also the Four Tops". Built as a
  third phrasing (behind the beat, held line ends) with open tune rhythms and an answer to every call.
- **Structural silence:** "perhaps as an alternative or add-on to build and drop". Built as stop-time, the pause, a
  cappella, the false ending. Tension from emptiness, not from rising.
- **Raw folk:** "like the Pogues or Dubliners which bring some of the rhythmic attack of ska but in a folk context".
  The oom-pah's off-beat is the skank; built as pub folk, with the jig and waltz in their own metres.
- **Words that don't matter:** "some form of lorem ipsum… where the words don't matter (eg sing in latin) but they help
  set a pattern". Built as each chorus's own Latin-like lyric; the slot is there for real words later.
- **The elements on the map:** "use fire, water, air, earth on the map rather than choleric, sanguine… follow through
  on your rotation 45 degrees". Fire at the top, water at the bottom, air right, earth left.
- **"This all feels like completing a stack on the music side. The photo-stuff and car-journey are then back into
  user-interface design and visualisation."**
- **The noise map, visible and editable** ("an 'advanced' option"): the order field drawn as a strip, time across and
  players down, tight to loose, with a cursor moving through it; the composer's leans (scat, arrangement, chord swaps)
  as a second strip. Re-roll it, change its scale (slow drift or quick change), paint areas tighter or looser as an
  overlay kept with the piece, so it stays repeatable. Under More controls, beside the step grid (step 14). Step 42.
- **Record what I just heard:** "I want to record what I just heard, not just what's coming". A recorder always
  listening: a rolling buffer of the last few minutes of audio (about 55 MB for five minutes at 16 bits) and notes;
  Keep that saves the last 30 s to 2 min, Record goes on from there. Step 41.

---

### 12. The drive centre: tracks, the road and two tabs (20 Nov, evening)

- **The road view became the centre.** On the first road view: "a good start. I think we'll start to find ways to use
  and improve it over time. It starts to become almost a drive centre, possibly with the styles/directions around the
  outside and then some dials to act as controls, and perhaps starting to bring in different images for the styles
  too." Built: the styles as turnings either side of the road (darker and earthier to the left, brighter to the
  right), a dashboard of dials, and each style's own country on the motorway (a night city for house, palms for
  bossa, fields for folk…).
- **Listening, not operating.** "The 'love it' slider can also become a 'love it' to 'change it' slider… a 'change
  it' button… under the 'change it' label, and a stay here above the 'Love it' point… a 'track list' sort of feel so
  you can set it going and it will drive through the tracks… Then Play, Keep, and Record and 'Listen as' sit
  together. And I'd put everything else into an 'Advanced' tab for people who want to play with the settings and
  drive the music themselves." Built as said: Listen and Advanced. The dials went to Advanced with the rest of the
  driving; they can come back.
- **Tracks, not an endless piece.** "Limit tracks to about 180 to 200 seconds… a bit longer for House or Furniture
  music – but nothing more than 400 seconds… unless we have a 'stay here' turned on", then "3 minutes might be on the
  longer side, 150 seconds might be OK". And they must not overlap: "the old track isn't finished, but the new one is
  going which makes it very confusing". That was a bug (tracks stacked while the next was composed); fixed, the
  drive keeps its blend: "if the overlap is sorted we should keep the 'drive' interpolated transition".
- **Surprise me is a way of listening.** "The 'surprise me' would pick styles/track types for me – so it doesn't need
  to switch into the track, just be the setting that the next track on the screen is being picked automatically. We
  can still click 'Change it' to move to the next 'Surprise track' in the middle of a song." Built as said.
- **Rejection, not selection.** "Four little 'tweakers'… a rejection of one of 'rhythm', 'bass', 'lead' or 'drums' so
  it gets moved to a new instrument or variation… where a track is rejected, that should reduce the likelihood of the
  style (or if a scene has recently switched – then that scene) recurring. A rejection model will then act to filter
  out things that are disliked and is easier than a selection model where you have to interact more when actually you
  just want to sit back and enjoy." Built: the tweakers under the road, Change it as a rejection, and the choices of
  lead, style, scene and each new track's parts weighted away from what was rejected.
- **The dashboard.** "These could be mixer sliders or levels… a 'change' underneath"; "keep the mixers on the screen
  under the drive… almost like the dashboard… add a tempo one too"; then the slider in the same block, full screen,
  no car ("we're the driver"), the controls floating over the road.

### 13. The producer's angles: a story in every song (20 Nov, night)

- **The critique.** "I sometimes get too much of a style or it becomes one dimensional (the feeling after 180 seconds –
  particularly in the rhythm section)… If we were hit-makers or producers what other angles would be being built in?
  I have a feel that there is more of a 'story' in the music so it switches modes. I also want to ban cliched
  key-changing… We haven't touched on classical things like Bach – that mix of complex into simple and back again. I
  like things like Art Of Noise, Stromae but also Bert Bacharach, Sergio Mendes, Zaz, Kurt Weill, David Bowie, Roxy
  Music, Paul Weller where there is something interesting to the music or the voice."
- **Built (all seven, "let's do all of that"):** no cheap key change; sections dressed for their part (close verse,
  open chorus, a half-time turn, the biggest last chorus); a signature moment per piece and a dropped beat once;
  harmonic surprises by adventure; the weave and the unison (complex into simple); French chanson, country, reggae and
  Britpop; a voice persona (low verse, half-spoken, twin).
- **Open:** odd phrase lengths (Bacharach's seven-bar phrases, a bar of 2/4) need the engine to allow bars of other
  lengths; Art of Noise's sampled stabs and found sounds (free recordings needed); cabaret (Weill), art-rock (Roxy,
  Bowie) and bossa pop (Mendes) as styles; a proper modulation in a middle eight, prepared and back; the sameness
  measure used by the composer itself, not only by tests.

- **Open:** the driving controls on the road (accelerate, lanes, the radio, horn and lights); more of each style's
  look; the photo to a style feeding the same scenery; whether the DJ set should end tracks too.

### 14. The lead sound, and words that sound like words (22 Nov)

- **The aim.** "The main thing I want to concentrate on… is the lead sound." A survey of what really carries leads,
  better sources, round-robin and other variation, archetypal phrases to hone each sound against; harmonic-plus-noise
  models learned from recordings ("learn the voice, rather than just reproduce it"); and the rhythm section's
  organic variation after it. The plan is LEADS.md.
- **The words.** "The Latin voices… constantly run into Wah-Wah which actually sounds awful. Real words and singing
  needs consonants (t, d, k) and cadence and spacing — YesTerDay… borrow from Scat, La-laing, Oohs and picking out the
  rhythm points in the word, not just slurring the syllables." Built: consonants said through slurs, word endings
  kept (hums and hisses always, stops before a rest), s, f, v, m, r and the n and s endings, the closure before a
  stop, "st" clusters, Latin stress fitted to the beats, little words as pickups, endings carried onto a next vowel,
  la-la, doo-bee and an open ooh mixed in. Scat no longer says "wah".
- **Queen.** "Freddy Mercury sings and then Brian May makes his guitar echo the sung pattern (and vice versa)": the
  guitar's answer, its borrowed inflections and the solo from the tune (LEADS.md, section 6).

## How the author works (for designing and testing)

- Chooses between two easily and reliably; doesn't like describing or critiquing sound. Test by blind A/B, not by
  questions.
- Plays, then reports in a paragraph of impressions. The most useful signals are the offhand ones ("samey was the
  major complaint", "it seemed that if I was slightly on dislike I got more variation").
- Thinks in pictures and metaphors (the random sheet, mood blocks, the motorway). Turn the picture into the design.
- Likes to discuss ideas before building, then "keep going". Brings new ideas mid-build; each is answered in the
  build that follows, and the plan reordered to fit (19–20 Nov).
- Listens in long sessions and reports per style; names favourites (20 Nov: funky soul, Euro-disco pop).
- Firefox on a Linux desktop first; Chromium only if it's proven necessary.

### 15. Plain is the ground (24 Nov)

- Blind, the plain strum beat the ornate nine times of twelve: "a little bit of ornamentation is good at times (like a throw)".
  Ornament and producer's moves are placed by the song's structure, never at random. Key changes banned inside a piece.
- The interface: two rows of four dials, each starting where the style has it; a singer keeps their own octave; a choir in parts.

### 16. Listening or driving; what the system can learn from either (25 Nov)

- **Listening.** "Easier to listen than needing to drive so much… you want to down-mark a part but let it play": judging parted from
  changing. Stars, a thumb down, listening through. Words in the moment (Ugh, Cheesy, Dull) wait for the blind test.
- **And driving.** The same evening: "now we're getting into it I am starting to want to drive more", then "liking driving a bit more
  now". A turn of a dial is an opinion: "mark that change for the style, but then put the changes back to zero… that way the system can
  learn the balances". Then the other dials too.
- **The lead's rhythm.** "A lot of our leads are on the beat"; then "the phrase always has the same start point". Tresillo, claves, bells
  and triplets by style; phrases held off or led into.
- **Call and response.** "OK if the lead is singing over the choir, but in call and response they should have similar volume levels." A dial
  on the road was "in the wrong place and looks wrong": automatic first.

### 17. The hit factory, looked at again (25 Nov)

- Simple to complex, then strip to the strongest sounds: where are we, what is missing. The critic marks faults, not hooks, and has never
  been set against an ear (the blind test). **Offered:** the essence arc (find the strongest part, open on it, build, strip to two, home),
  rewriting the weak part by takes and locks, in funk, house and Motown first.

### 18. Other people's journeys (25 Nov)

- "I really like the idea that someone else with Claude could take key parts and move it in other and better directions. I'm not particularly
  musical, but it would be astounding to hear what someone who is musical could do directing it with their own Claude. I know packaged software
  makes people money, but I much prefer the share, improve and collaborate model."
- **A licence, explored and not set** ("I don't want to set the licence yet, just explore what might be possible"): the author leans to open source,
  acknowledged, with changes open too. Suggested: AGPL-3.0 with a required credit; music people make is theirs; sounds under their own
  licences (the CC BY-SA drum kit is the awkward one). To be checked by somebody who knows.
- **Set (2 Dec):** "add the open license we discussed with access to the CLAUDE.md and core architecture documentation into the dist/
  version so I can invite people to try Kumobeat both driving it, and potentially updating and modifying it with their own version of
  Claude. The licence should have anyone extending/using Kumobeat should give credits back to the original and Dobney Research, and keep
  their versions open for other people also to experiment with." AGPL-3.0-or-later with two additional terms (section 7): keep the credit,
  mark a changed version as changed (`LICENSE`, `NOTICE.md`). The build publishes the documents as pages (`/open/`) and links to the
  source on GitHub, `github.com/dobneyresearch/kumobeat` ("I'll also put it up on Github, so I don't think it needs a .zip"). Not yet checked by a lawyer.
- **Drafted:** CLAUDE.md (house rules apart from taste) and README.md (good first journeys). Adding a style rehearsed in a fresh copy: one
  new file and three entries. Not yet: loading another's settings or style; a second person trying it.

### 19. A song built around its idea; two views in one song (26 Nov)

- "Often bands will write a hook or theme and then construct the song around that idea - is that how we're constructing the music, or are
  we more generic than that? Secondly, bands often seem to blend two 'views' or styles together, so you might get the classic upbeat chorus
  with the hook, but they might run a verse as something mournful in a slightly different mode - blending the two ideas together to a
  unified piece… or am I mistaken (which I can easily be)?"
- Not mistaken. Found: a hook a piece, but over stock chords, and verses only a fragment of it. Built for three styles: the verse's own tune,
  the verse in a darker mode in half the pieces, the two together in the last chorus. The key ban narrowed to what was cheesy: the lift.
- Open: the chords found for the hook; a pre-chorus that climbs; the verse's view in arrangement too (half-time, a closer voice).
- **Hook first, with games** (26 Nov, round two of the blind page): "definitely the variation ones this time that work better - the
  off-the-beat feel." Round one, without the games: no difference heard. The games are the point, not the order of writing.
- **The hidden watermark** (later that day): "where this actually becomes noticeable is on a long session of listening across multiple
  songs - my ear catches the 'same-iness' over time… being in one mode all the time is fine for one-offs - we're doing well on the music -
  but it leads to a hidden watermark in the music that you start to notice - which would then suggest sometimes yes, sometimes no is the
  better answer." A rule for every device, not only this one: whatever a piece always does, a session hears. Built as shares by piece.

### 20. Phones: playing, and then sensing (30 Nov)

- **Playing.** On the author's Android phone it glitched at and before the change of track. Measured there (over the home network, no email
  on the phone): its sound rendered offline in a fraction of real time, so the trouble was playing live, not the sound or JavaScript. Fixed by
  rendering ahead into finished audio, played as media. The lock screen shows no controls (Firefox, a live stream).
- **Sensing, next.** "An app that can feel and listen" from the first conversation. Movement setting the tempo (walking or running pace),
  listening to the room, and: "listening to another phone generating or playing music, and then improvising against that (or phones working
  together as a 'choir' - harmonising)". Kumobeat phones together need only share a seed and a clock (every piece is composed from its seed,
  and the choir is written in parts); listening to other music means following its beat, key and chords from a microphone, a harder step.
  Each phone playing one part would also ask less of it.

---

### 21. Scene matching, not photo reading (1 Dec)

- **Colour alone was too random.** Trying landscapes, nature and urban: "not really getting a strong sense that the image is locating the
  music too well… Grunge/Irish jig and BritPop come up a lot… I would have at least expected some split between 'natural' and 'urban' and
  something of the 'rhythm' of the photo." Measured: only mood was set for every style (energy for six), so most styles sat on the same spot
  and the few at the edges won.
- **Faces and objects are out of reach without an image model, and the author doesn't want one** ("something that should be a bit playful
  and scene matching"). So: "describe it as 'scene matching' and perhaps borrow from ideas about mood and colour from things like interior
  design or movie art direction." A picture is read as a set is lit and dressed, and lands on a named look (Golden hour, Neon night, Noir,
  Scandi calm, Industrial…), each with styles chosen by hand. A face is read by how it is lit.
- **Two rhythms:** "the horizontal rhythm will show horizons (beach, mountains etc), while the vertical rhythm will show space or
  busy-ness and imply something around time." And the picture in parts: "splitting the picture into quadrants and sixths or nineths
  because I think each portion will show something different (or the same)." Ninths, for a centre.
- **A track for the picture (1 Dec):** "setting tempo, interleaving and interpolating to try to make a track for the picture… let's get all
  the way to the interleaving stage - we also sort of have the photo as a guide to a noise-map too." Built: the tempo, the looseness, the
  grain on the noise map, and two styles taking turns. Interpolating (by part) waits for a listen.
- **Heard (1 Dec, late):** the whole band changing at once "snatches at the ear too much"; "it isn't quite working as an idea, and the
  transitions don't hit the spot… just focusing on the music with the transitions to start with - see if we can get the transition/two part
  music to work, but I'm not sure if we have enough nuance in the reading of the pictures to tune it to a style - the human eye is much more
  sensitive to what's happening in the picture."
- **Heard again (1 Dec, after the four ways):** from the photo page, "the Reggae to Boom-bap (Sandy) is definitely smoother now and a nice
  transition. As is lo-fi hip-hop to G-Funk. And Britpop to Minimal is OK too." On `/lab/two-styles.html`, part way through: "generally it
  is smoother. Britpop C snags, A&B are equally good. Looks like this is going in a good direction." (The page's answers, when finished,
  say which way is behind each letter.)
- **Round one heard (1 Dec):** "In general all fairly good." The guest's groove on the host's instruments smooth in every pair rated, best in
  three; picture tracks now take over that way. Then: "We can try it [the groove with some of the guest's own sound]. I'd be interested to
  hear if it makes the transition from track to track smoother too. But this melding together is adding an additional dimension which
  would be fun to bring to the main driving board too (sort of a 'Style fusion' addition to surprise me where it picks two styles and melds
  them)." Built: round two on `/lab/two-styles.html` (the groove against the groove on the guest's kit, with its drums and bass, and with
  its instruments arriving in turn); Style fusion by link, `?fusion=1`, no control yet. Track to track: not yet tried.
- **Round two heard (1 Dec):** "The Wall of Sound to Deep House felt noticeable, but not necessarily bad - I think it's because there is a
  pause point which catches my ear. Bossa Nova to Deep House didn't feel as smooth - the rhythm change is noticeable - probably OK, but not
  smooth feeling." The groove on the guest's own kit best in three of six, never snatching: now the way for pictures and fusion. The pause
  is the Wall of Sound's own stop on the last beat before its chorus (there with it alone); the guest's verse is sparser (about 2 drum hits
  a beat to its own 3 or 4, then 7 or 8 in the chorus).
- **Then (1 Dec):** "I like the next step for fusion weighted according to similarity so please set that up. I'd like to get both the
  fused tracks as a thing, and the transitions between tracks on the drive then I can do a fuller listen to both - I'd still be expecting
  the drive to feel more jerky as you get the sense of moving from one track to another, compared to the smoothness of two fused styles in
  one track." Built: each style's beat measured (`beats.ts`), fusion's partner most often from the nearest third by beat; a lead-out on the
  drive (`?leadout=1`): the old track takes the next one's groove on its own instruments for a phrase, then the blend.
- **Parked (1 Dec, the end of the session):** "The photo stuff has moved us on in terms of the fusion idea, but I think it will still need
  work downstream, but can be parked for now." Where it stands: interleaving built and its way chosen blind (the groove on the guest's own
  kit); Style fusion and the lead-out by link, not yet heard together over a session; the picture reading paused ("the human eye is much
  more sensitive"). Still open from "the very very interesting idea" ("blend styles either with interleaving sections, or as a purer
  interpolated blend"): the interpolated blend, part by part; the rows as layers (sky, subject, ground), the columns as time. Next: the
  sensors (section 20).
- **On the board (16 Dec):** "Add fusion and leadout to the build as a randomised feature that comes on when choosing the next track with 60%
  likelihood of fusion. And add a likelihood of 'fusion' in the advanced settings as a slider so it can be played with by advanced users."
  Done: 60% of the tracks Surprise me picks, the lead-out as often; a Style fusion slider in More controls.

### 22. The lead voice: produced, then phrased (16 Dec)

- 16 Dec, after a longer listen: "Lead voices… this is still the weakest part of the sound. It can work and be OK, but it is lacking
  something somewhere. Given where we are how can we improve this to capture more of the natural song and pop styles?"
- Three layers put to the author: how the voice is produced (a pop vocal is the most worked-on thing in a mix; ours went in nearly as sung),
  the voice itself (a buzz through three resonances), and what it sings (a tune with syllables on it, rather than words with a tune).
- The author: "I don't sing myself. Add the production elements - I think they are worth doing. Second thing is that I think we need to work
  on the 'phrasing and rhythm' of the line. I'm wondering if we need to do some development around poetry or open-source songs (eg
  Christmas Carols) just to get a more natural phrasing. We can look at the voice itself after those."
- On the sources: "I agree about the churchy-ness of carols. Though gospel has strong links to pop music. My worry about folk music is a bit
  of a lack of dance-ability. Definitely learn patterns, don't copy (neither songs nor poetry)."
- **The plan:** (1) the production, compared blind; (2) the line's rhythm measured per style (pushes ahead of the beat, the one left to the
  kick, repeated cells, gaps between lines) against published figures for pop melody; (3) "words first, then push": a hidden skeleton of
  stresses sets the tune's rhythm, then the style's habit moves it (pop and Motown an eighth early, funk a sixteenth, reggae laid back),
  lines in pairs, a held last word and a breath, paired lines rhyming by vowel; patterns learned from public-domain spirituals, early blues,
  ragtime-era songs and playground chants, never their tunes or words; (4) gospel's runs and vamps, by share; (5) then the voice itself.
- **Production built (16 Dec), by link and on a lab page, not in the app yet:** `fx/vocal.ts`. Heard at `/lab/vocal.html`, five sung styles
  three ways.
- **Heard blind (16 Dec, `vocal-v1.json`):** light best in three of five (Britpop, Euro-disco, country), as sung in two (Motown, the soul
  ballad), the full treatment in none. Liked or fine: light 3 of 5, full 3, as sung 4. The author: "I found I was reacting a bit to the style
  because I've got too used to the sounds and find some a bit dull and shuffly with wah sounds - I'm hearing the watermark."
- The author, on going on: "I want to continue with the phrasing. This is where I hope some of the watermark disappears - it could be
  shared swing, but it's in the music and instruments, not the production. My problem is that if I listen to tracks individually I can't
  distinguish well enough what is causing the issue, but if I listen over time my ears pick up the same-iness. Interestingly, because we
  have variation built in it can change and improve - and only affect the start of the songs, but then have them get better."
- **The line measured (16 Dec, `npm run measure:lines`, `docs/feasibility/lines/`):** 36 styles in four-four, six seeds each. Against
  Tan, Lustig and Temperley's 80 rock songs ("Anticipatory Syncopation in Rock", Music Perception 2019): there, a third of stressed
  syllables are pushed ahead of a beat and held over it (.228 by an eighth, .105 by a sixteenth: about 15% of all notes), and 77% of the
  eighth pushes come before beats 1 and 3; 19th-century English song has none. Ours: **the verses are square**, 6-7% of notes pushed and
  only 27-39% of those before beats 1 and 3 (the choruses 17-22% and 75-77%, like rock); **almost no pickups**, 1-3% of lines start in the
  bar before; **chorus lines hardly breathe**, 21-25 notes before a rest of a beat (verses 7.5), lines end on 1.3-1.6 beats; **the first
  chorus loops**, 79% of its bars have the rhythm of one or two bars before (later choruses 30%). So a song's start, its first verse and
  first chorus, is its squarest and most repeated part, in every style.
- The author: "Yes. Keep building." **Built (16 Dec): the verse phrased as a singer would** (`compose/lines.ts`): in a verse's line
  (its own tune, or the hook's call), some beat notes sung ahead of their beat and held over it (an eighth from 100 bpm, a sixteenth below:
  about a quarter of a second, as the paper suggests), beats 1 and 3 more often than 2 and 4; some lines led into from the bar before. Each
  line pushed the same way every time it comes round; each style its own habit (pop and soul most, the chansons, bossa, jazz, reggae and
  ballads a little, ska and country less, the Celtic air, the jig, the classical and machine-led styles not at all); each piece its own
  amount. Measured, all styles' verses: pushed notes 6-7% → 11-12% (first verse 13%), of the eighth pushes ahead of beats 1 and 3 27-39% →
  58-63%, lines led into 1% → 12-21%. Choruses unchanged. *Not heard*: `/lab/lines.html`, six sung styles, as written against phrased.
- The author: "Keep going." **Built (16 Dec): the chorus's lines breathe.** Measured: 96% of hook phrases held their last note to the
  bar line (the next line came in with no breath), 79% began on the one, and every phrase of a hook had one rhythm, the answer changing
  only its notes. Now a chorus line lets go before the next: an eighth after the call, a beat at the end of the pair; and in about three
  pieces in five (by Variation) the answer comes home early, the note before its last left out and the last note sung there (not where the
  hook's rhythm is its game, which only breathes). Measured: chorus notes between rests of a beat 21-25 → 12-13; the first chorus's bars
  repeating one or two before 79% → 72%. *Not heard*: on the same page.
- **Heard blind (16 Dec, `lines-v1.json`):** phrased best in Britpop, Euro pop and country; as written in Motown, pop funk and soul. The
  author: "Done the phrases test. I think they should stay definitely. Interesting that it splits so some of what we have already also
  still works." Kept; the soul and funk styles (whose own hooks already lean) given a lighter habit. (The page renders when played: the
  chorus breaths, built during the listen, may have been in some of the clips.)
- The author: "Do the words first. Once we have that I'll upload." **Built (16 Dec): the verse made words first** (`lines.ts`:
  `scanned`, `verseLines`). In about two pieces in three (by Variation) the verse's own tune takes its rhythm from a hidden stress pattern
  instead of the seven fixed verse rhythms every style had shared: three or four stresses to a two-bar line, on the half bars, each followed
  by none to three unstressed syllables (the feet of English verse: DA, DA-da, DA-da-da), the last stress held to a breath; lines in pairs
  on one metre (4-4, 3-3, or the ballad's 4-3, whose short line holds longer and may start after the one), the second scanning like the
  first but for one foot; under a busy hook, sparer. No song or poem used, only the shape. Then pushed: a stressed syllable sung early
  carries the short syllables in front of it with it ("fun-ny", the paper's example). Measured, all styles' verses: bars repeating the
  rhythm of one or two before 32% → 4-8%; pushed 11-12%; of the eighth pushes ahead of beats 1 and 3, 87-88% (rock 77%); lines led into
  14-17%. Three arrangement checks now count the tune held over from the bar before (the echo, the counter-melody, the verse brought back
  under the last chorus). *Not heard*: `/lab/lines.html`, round two (as written against all the phrasing).
- **Built (16 Dec): gospel's runs and the vamp** (`lines.ts`: `runs`, `runInto`). In the pieces that have it (decided once a piece, by
  style: soul, Motown, Wall of sound most; the dance floor's divas often; pop, country, the café styles now and then; never folk, the
  classical or the machines' tunes), every chorus after the first ends with a run on its last word: a quick turn of 16ths (16th triplets
  below 90 bpm) down the five-note scale and up into it, or up and over where there's no room above, the one syllable carried through,
  taking the breath's place. And the outro vamps: the chorus's last line again and again, with its words, the run every second time and at
  the end. Measured, all styles 10 seeds: 119 of 410 pieces have the habit, 48 sing a run (the chorus's last word often starts too late in
  the bar for one), 53 vamp. *Not heard.*
- **Country's rhythm section (16 Dec).** The author: "Finding I really don't like the country style that we have… It's very plodding and
  dull - lacks country's sort of sense of fun. It's all in the rhythm section. At one point it had more interest when it was more
  fingerpicking. It would be worth cross-checking with country music artists like Dolly Parton or Johnny Cash - it's not my favorite type of
  music, but it's normally playing on heartstrings." Country had the pub band's drummer (8th hats, a tambourine in 8ths, an open hat every
  other bar, brushed 16ths on the snare over them) and an oom-pah bass on every beat. Now its own, in the spirit of the boom-chicka and the
  two-step (no record copied): each piece a train beat (brushes, the off-beat 8ths leaning, no hats) or a two-step (a cross-stick on two and
  four, a light hat, the snare and a tambourine in the chorus, the kick's pickup); a two-beat bass (root on one, fifth on three) that runs
  three scale notes into the next chord at phrase ends and always into a chorus; fingerpicked guitar in 60% of pieces (was 45%). Measured,
  40 songs: bass notes a bar 3.4 → 1.9; bars with a run 8%; hats a bar 8.0 → 3.8; snare hits a bar 13.1 → 5.7. Blind, the same songs
  with the old and the new: `/lab/country.html`. *Not heard.*
- The author: "Add the playing on the heartstring element." **Built (16 Dec):** in about half of country's pieces (by Variation) the tune
  cries, the device Motown and the soul ballad have on every piece: a leap up to a long top note and a sigh back down (now a share a
  style can take, `Family.cries`). Measured, 80 songs: 43 cry; the leap into a long note 5.7 semitones against 3.6, the long top note 5.1
  above the line's average against 3.4. And two chord turns among country's own: I–vi–IV–V (the heartbreak turn) and I–IV–iv–I (the sad
  minor four, borrowed from the minor key), I–V–vi–IV more often. These reach the 30% of pieces whose chords aren't found for a hook
  written first. A verse in its own minor chords was tried and left out: it switched off country's verse in another mode on the same home
  note (verses starting on a minor chord fell 47% → 35%). *Not heard.*
- The author: "Let's do the voice itself then. My aim is just to listen to sets rather than the lab/ stuff because I find the lab bits
  really difficult to distinguish, but I hear more clearly over repeated listening to a mix of music strangely enough." **Built (16 Dec),
  on in the app** (`?voice=old` for the voice as it was): the breath carried by the folds' pulses, the brightness moving through a note,
  jitter and shimmer on every note, and a fourth and fifth resonance (3–4.5 kHz from 53 to 40 dB under the whole). Level unchanged. LEADS 17.
  *Not heard*: for the author's sets.
- The author: "Do the rhyme by vowel and the verse words and then VocalSet… I think this is worth following through completely."
- VocalSet, stage 1 (16 Dec, LEADS 18): measured across its 20 singers and the voice's vowels and buzz fitted to them, on in the app (`?voice=old` back); *not heard*. Stage 2 built: a learned voice behind Lead sound: Learned, *not heard*. The author on guitar leads: "Not committing to the guitar stuff yet, but we might do that too": NSynth (CC BY 4.0; 16 kHz, so nothing above 8 kHz), GuitarSet (CC BY 4.0, acoustic), IDMT-SMT-Guitar (CC BY-NC-ND, unusable).
- The author: "I think we will do the guitars too." The electric guitars' strings learned from NSynth's training set (47 electrics; LEADS 19), on in the app, `?guitar=old` back; *not heard*.
  **Built (16 Dec): rhyme by vowel, and the verses' words** (`words.ts`: `rhymeFor`, `rhymes`). In most pieces (85% by Variation) the
  chorus's call and answer end alike: the same vowel and closing sound on the last syllable, and where that falls unstressed the same vowel
  before it ("a-MO-re / do-LO-re"). Verses now sing words (with Words chosen): each verse its own on the same tune, as a song's verses do,
  where the chorus keeps its words; a verse's lines rhyme in pairs, each pair its own sound. The open "ooh" had been sung as "oh" (fixed).
  Examples (country, seed 2): chorus "vi-ta cor ca-ri-tum / tu-a cor om-nis num"; verse "fe-lix cor cis / … do-lor pis". *Not heard.*

## Parked ideas and later phases

- **Dig and strip** (Phase 2): complexity to simplicity, sampling as reduction.
- **Conductor and landscape** (Phase 3): the emotional map; scenery and a planned route are its first steps.
- **The DJ** (Phase 4): sets of pieces with an arc of energy; the morphs are its first steps.
- **Moving** (Phase 5): running cadence, motion, the room's sound.
- **User leads** (Phase 6): tapping, humming, drawing the music; player lanes ("keep this bass, new drums") first.
- **Devices together** (Phase 7): phones that listen and play along.
- **Voice** (Phase 8).
- **Demonstrations:** each control shown working the first time it's used.
- **Other listeners:** a session with people in their early twenties.
- **Sharing:** the logo and share card exist; a hosted version would make sharing real.
- **The picture reading** paused (section 21). (Style fusion and the lead-out went on the board on 16 Dec.)

---

## Log

| Date | What moved |
|---|---|
| 17 Nov 2026 | The founding conversation: hit craft, the random sheet, complexity to simplicity, emotional journeys, computer proposes, sensing, the DJ, devices together. Name: Kumobeat. Phase 0 proofs; the order map in sound ("not telephone music"); natural sounds win; variation is key |
| 18 Nov 2026 | Transitions and evolution over build and drop; morphs, chapters and song shapes. Fifteen styles, including bossa nova, café jazz and ska. Logo. Winds from public-domain libraries. A hit-craft critic and taste model. The market-research dial idea: a like line on the timeline and five reactions |
| 19 Nov 2026 (afternoon) | The newer styles lag the originals: deepen styles, with carries and simple ↔ rich. Transitions should slide (change lanes) or stop and restart (a turn); three listening modes. A free-form colour map; driving into the scene as a view. Classic synths. A singing voice asked about. All planned as milestone C, the drive |
| 19 Nov 2026 | From reacting to steering: the motorway picture and "colour". Scenery (motorway, backroad, hills, lake, castle), a dial that steers and drifts back, three reactions that act. The tune given the beat's variation; fourteen tune instruments; the mellow styles slowed. Background versus foreground listening appears as a thread |
| 19–20 Nov 2026 (night) | The four humours as the colour map's corners; air and earth as a palette; a photo to a style as the long aim. Consonants and scat; chords varied on repeats; the noise map for choices; swing part by part. Guitars and the guitar bands; the arrangement (backing singers, counter-melodies, accents); Motown, funky soul, funk, disco, Euro-disco pop, furniture music, the Celtic air; more creative bass lines; horns that tongue; the tune phrased with the beat |
| 20 Nov 2026 | The elements on the map; crooning and call and response; Motown's purpose; structural silence; pub folk; words that don't matter; three-four and six-eight (jig, waltz); the minor verse and the major chorus. "Completing a stack on the music side." Next ideas: the noise map visible and editable; recording what you just heard |
| 20 Nov 2026 (night) | The producer's angles: a story in every song, surprises, complex into simple, four new styles, voice personas, no cheap key change; the dashboard |
| 20 Nov 2026 (evening) | Keep that; the noise map under the lid; the road view, then a drive centre (styles as turnings, dials, each style's country); two tabs, Listen and Advanced; tracks of about 150 s; Surprise me as a setting; the tweakers and a rejection model |
| 22 Nov 2026 | The lead sound as a side project (survey, DDSP-lite, the bench, Queen's echo); the Latin sung as words, not wah-wah |
| 24 Nov 2026 | Plain is the ground, ornament placed by the song; key changes banned; two rows of dials; the choir in parts; the spoken pluck |
| 25 Nov 2026 | Saved pieces, export, the step grid, the photo and the dial's search; slow devices; the tune's own rhythms, then how its phrases come in; the hit factory looked at again and a blind test of the critic; judging parted from changing; dials learned by style; answers up to the lead. Parked: the slip road, the driving controls. Held: new styles |
| 26 Nov 2026 | Lite left as it is; Copy settings; open source explored (README, CLAUDE.md for other journeys; the drum kit's share-alike stated); the verse with its own tune and a darker mode; "sometimes yes, sometimes no": the hidden watermark, measured; intros and hook shapes by the piece; the hook first with its chords found, then hook games ("the off-the-beat feel"), spread by shares |
| 30 Nov 2026 | A longer listen: variety liked over simple hooks (hook first by default), the repeated catch grates, chanson's vocal fuzz, classical themes into simpler styles; the remaining watermarks, a pre-chorus, the darker verse in half time and classical development built together; the phone, the photo and sensing as the next chapter |
| 30 Nov 2026 (later) | The phone over the home network (https, reports sent back); measured; rendering ahead on phones and tablets, the screen kept awake, played as media; phones listening and playing together as the sensing ideas; next session: the sensors |
| 1 Dec 2026 | A listen that "felt good"; Surprise me on at every visit unless turned off itself; Playing around, to experiment without teaching it; the sensors next, the photo first |
| 1 Dec 2026 (later) | Photo reading tried: colour alone too random; scene matching instead, named looks from art direction and interior design, two rhythms and the ninths; blending styles as the next idea |
| 1 Dec 2026 (evening) | Scene matching in steps; the author's style corrections (Sandy, Commotion, Reggae calm and Ska noisy, electronic for bright colours, a red accent towards funk); a track from a picture: tempo, looseness, the grain on the noise map, and two styles interleaved |
| 1 Dec 2026 (night) | Two styles in one song by ear: two blind rounds, the guest's groove on its own drum kit; Style fusion with Surprise me, partners by beat; a lead-out between tracks on the drive; all parked ("will still need work downstream"); the sensors next |
| 16 Dec 2026 | Style fusion on the board by chance; the lead voice "still the weakest part": produced as a pop vocal (blind page), then its phrasing (words first, pushes), then the voice itself |
| 16 Dec 2026 (later) | Listening in sets, not on lab pages; country's rhythm section ("plodding and dull") and its heartstrings; gospel's runs; the voice made a person's; rhyme by vowel and the verses' words; VocalSet for modelling, not its voices: the voice fitted to its singers, then a learned voice with its rasp; the electric guitars' strings from NSynth. Sensors next. Heard: the new voice "more like a saxophone than a voice… We had it better before": the old voice back as the default; compared by ear: a singer holds notes clean and the breath and tremor come as the breath gives out; stops are breath, not clicks (LEADS 18). Parked |
| 17 Dec 2026 | The voice: "we seem to have over-embellished"; the old voice as the ground with natural sounds over it, found in the lab, without the band ("the voice work… without the distraction of other instrumentation"): the voice alone, then a cappella, the beat, the band, call and response, the lead over a choir. A spoken, rhythmic voice (a poem's) as a first step to come (LEADS 20) |
| 17 Dec 2026 (later) | The layers "not hitting the spot… something deeper": high voice a flute, low voice "trumpets or… down a drain pipe". Measured: the old voice lacks the singer's formant (2.5-3 kHz); fitted and in the lab. The author's picture of a voice: a breath's shimmer, variation, a hum from the head, more shimmer as it ends, and consonants and rhythm shaping it more than an instrument's (LEADS 21) |
| 17 Dec 2026 (evening) | Rounds three to five: closer by measure, "Still not there"; the horn and the pipe are the timbre, not loudness or pitch. "Look at non-classical singing voices. Classical tends to want to sound like an instrument"; compared with untrained singers (Vocadito). Then: "build a new voice sound… We can keep them as old versions": the sung voice made anew, behind `?voice=next`, round six in the lab (LEADS 22) |
| 18 Dec 2026 | Round six heard: "The new voice is better, so I think we should implement that as the default so i can get used to listening to it"; still "the 'singing into a bottle' sound with the Britpop - almost like too much reverb instead of letting the voice flow away into the air": the singers' short room, round seven (LEADS 22). Round seven: out of the room 3 of 4, the default; "I think we're probably settled on new voices. What are the next steps on our voice journey?" |
| 18 Dec 2026 (later) | "Do 2, 3 and 4 then 1. Didn't we have some more things to try (eg poems or vocal rhythm and starting with a sung phrase) or are those incorporated now - possibly as variations?" Then: "let's also do those builds once 1-4 are done". Round eight in the lab (more air at the ends of the range, the singer's octave by the tune, the backing singers on the new voice or the old); the cost looked into; the voice first and a spoken verse, each in some pieces by its share |
| 18 Dec 2026 (night) | "Can you do the one worklet per singer to cut the cost" (done: a few a singer, LEADS 22). Round eight heard: more air 3 of 4 but each with a fault ("too much rasp (sounds like a sore throat)… clean that up and it might work"; Britpop "fuzz/rattle"); the high tune brought down chosen, the low one raised not ("I'd go for B, for the lower voice"); and "a big 'boop' sound right at the start of the phrase and that immediately hears as trumpet or trombone… the first hit is like a trumpet burp" |
| 19 Dec 2026 | "Finish up, then start on the phrase-start boop. I looked at sketch but didn't realise what I needed to listen to. Can you create a dropdown so I don't miss it. I also want to get to consonants, English word and rhythm and rhyme. Keep going to the end on this overnight." Round nine: the phrase's start (measured against real singers: a semitone under, gliding up), gentler air, the words in English (rhymed, stresses on the beats; LEADS 23); the sketch lab's "New to hear"; consonants in the mouth tried and left for a worklet with the mouth's air on its own |
| 19 Dec 2026 (later) | "One other thing we were looking at was guitars. As I was listening I ran into Metal -  still don't like the sound of the lead guitar and the rhythm has too much grunge. Lead guitar doesn't quite have hammer on/offs - either a slide or clearer hammer-ons. Should be played down the neck. (and clap-climb drop). Lead is too much accoustic - full metal guitars have a metal 'scream' to them - very vocal with a lot of musical energy - almost like a guitar violin mix. Musette Waltz is dull in the rhythm section - very plodding - a waltz is a graceful dance and it sounds like a stomp. French chanson can bring the lead sound forward a bit. Doesn't need a quiet fill section or drum. The rhythm guitars are quite nice and bouncy. Would also have an accordian in here. Celtic air - the chorus could come up more into the sound - too much in the background. Euro house clap-climb to drop becomes cliched over time. Euro-disco bass line ends up sounding very familiar on repeated playings." Each turned into something measured and changed in the app with a way back (`families/trials.ts`; `?styles=before` for all): builds roll into the drop in a third of pieces, not every one; Metal's rhythm on a tight amp, its lead sustained ("scream"), hammered and slid; the waltz lifted; French chanson without its middle, an accordion under the choruses, its voice 2 dB up; Celtic air's chorus opened out; Euro-disco's bass from nine rhythms, not three (STATUS, 19 Dec later) |
| 19 Dec 2026 (later) | "By down the string I meant one string played closer to the bridge which is the common more taught sound that many metal guitarists use." Metal's lead picked close to the bridge and heard by the bridge pickup (`metalTone.taut`, LEADS 24) |
| 19 Dec 2026 (evening) | "So I've done round nine. I think what comes out strongly is that the voice should not have the rasp. The instruments can have it, but I think the voice itself needs to be cleaner and more natural over the top (the constrast will be better). I couldn't quite pick up the difference between latin and English sounding to be honest." Then: "I'd keep English words on - I think that needs a fuller listen over time. Let's update Country's lead so it better fits the style. I'd like to do 9 - particularly the style build on voice and rhythm - but will skip the ccMixter." The rasp off the voice, the phrase start and English the defaults; Country's verse told as a story; a style of voice and rhythm (a new style, by the author's choice, past "no new styles for the moment") |
| 19 Dec 2026 (night) | Round ten, the consonants made in the mouth: Voices and hands, "A - the reverb gives it quite an echo-y sound. Bit of top hiss and boop at the bottom. B is cleaner and more spoken"; Britpop, "A is quite boom-y and horn-y. B is also boom-y. Too much bottle."; Motown, "B sounds a bit better - less reverb"; Country, "A sounds a little bit garbled". Split 2 and 2: left off; Britpop's bottle still there |
