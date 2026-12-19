# The lead sound: a side project (from 22 Nov 2026)

The author, 22 Nov: "The main thing I want to concentrate on for the next session though is the lead sound — I think
this needs a dedicated piece of work to explore what works and how to improve it." And: "I like the
harmonic-plus-noise model DDSP-lite as it fits with what we are doing… move some of the recorded voices towards a
harmonic-plus-noise model (in other words learn the voice, rather than just reproduce it)."

## 1. What carries the lead in recorded music

No systematic count of lead instruments by genre turned up (the McGill Billboard corpus and Hit Songs Deconstructed
annotate instrumentation, and BMI notes the electric guitar as pop and rock's core and synthesised sounds as today's
pop's). From the genres themselves:

| Tier | Lead | Where |
|---|---|---|
| 1 | **The voice** | Nearly everything with a chorus: far ahead of all else |
| 2 | **Electric guitar** | Rock, Britpop, British beat, metal, blues, soul, country (twang) |
| 2 | **Synth lead** | House, disco, Euro-pop, trap, funk (and the talk box) |
| 2 | **Piano** | Ballads, soul, Euro-disco, lo-fi, house's piano anthems |
| 2 | **Sax** | Soul, Motown, jazz, 80s pop, boom-bap samples |
| 2 | **Violin and strings** | Disco, country (fiddle), Celtic, chanson |
| 2 | **A horn section** | Ska, soul, funk |
| 2 | **Harmonica** | Blues, country, folk, British beat, reggae's melodica |
| 3 | Flute | Bossa, jazz-funk, Afro and Latin, Celtic |
| 3 | Clarinet | Early jazz, klezmer, chanson, swing |
| 3 | Accordion, whistle, organ | Chanson, Irish, gospel and soul |
| 3 | Vibes, marimba, kalimba, steel pans | Jazz (vibes), Afro, lo-fi colour: mostly counter-melody and ear candy, rarely the lead |

**What this says about ours:** our hook lists lean on mallets and plucks (vibes, marimba, glock, kalimba, pluck),
which are tier 3 or ear candy; the two that matter most (the voice, the electric guitar) are both synthesised and
the least convincing.

## 2. Why our leads don't convince

1. **The performance between and within notes.** Each note is a separate sample or synth note with an envelope. A real
   lead lives in the joins: slurs, scoops, a vibrato that grows, bends, breath, fall-offs.
2. **The writing isn't the instrument's.** Every lead plays much the same tune; a guitar bends to its target, a clarinet
   runs and glides, a sax scoops and honks.
3. **The choice:** too many mallets and plucks (the glock, ocarina and high mallets are the likely "squeak").

## 3. The sound sources

| Source | Licence | Use |
|---|---|---|
| VSCO 2 CE, VCSL (what we have) | CC0 | Keep; the analysis source for harmonic-plus-noise models |
| University of Iowa MIS | The page (read 22 Nov): "may be downloaded and used for any projects, without restrictions". Anechoic, real players, ff (vib and no vib; violin arco and pizz) | Real references in `lab/learned.html` (private/references/instruments/); a candidate source to learn from or ship, for trumpet, trombone, sax, clarinet, flute, violin |
| Philharmonia Orchestra samples | Free to use in music, but not to be sold or made available "as is" (as samples or a sampler instrument) | Reference only |
| Wikimedia Commons harmonica | Public domain clips; a live performance CC BY-SA 4.0 | The real harmonica reference (Iowa has none) |
| Public domain recordings | US government works (the US Marine Band on Commons); Musopen's PD recordings; 78s before 1926 (US) or about 1956 (UK) | Phrasing and style in context (78s too poor in fidelity to learn a timbre from) |
| **VocalSet** (Northwestern; 20 professional singers, all five vowels, 10 h, many techniques) | CC BY 4.0 | Learn the singing voice: its spectrum by vowel, pitch and loudness; vibrato; breath |
| **Mozilla Common Voice** | CC0 | Spoken consonants to learn the voice's bursts, hisses and transitions from |
| DDSP (Magenta) pretrained models | To check | A trial against ours: same inputs (pitch and loudness curves) |
| Neutone | — | Runs only inside desktop music software; not usable in the browser |
| Library of Congress | — | Whole historic performances: reference listening, not samples |

## 3a. Consonants: what the voice lab taught (22 Nov)

- The wah came from the mouth's sharp resonances moving slowly: the first resonance must jump when a consonant
  opens; the second and third move over about 40 ms (that move is what tells "ba" from "da").
- Each consonant is said by its class (stops burst, nasals hum then click, the l's tongue-tip flick, hisses ahead of
  the beat, only the w glides), at a singer's loudness (an "s" 4–14 dB under its vowel; a "t" cracks).
- The author, at first: "I can't hear the differences on the alphabet board at all… a bit of annoying background
  hiss": the consonants were 20 dB too quiet and the hisses a slow wash. Fixed and measured in the voices lab.
- **The ceiling.** A buzz through three filters can only go so far with consonants. The next step is learned
  consonants: their bursts, hisses and transitions measured from real recordings. VocalSet has vowels only;
  **Mozilla Common Voice** is CC0 speech (consonant onsets are much the same spoken and sung), and the same harmonic-
  plus-noise analysis can learn them (or short consonant onsets can be kept as tiny noise samples, as concatenative
  singing synthesisers do with their diphones).

### The syllable bench (22 Nov)

The author: "it sounds like wah+click or wha+shimmer… I wonder if it needs to be compared to real syllable
pronunciations… 'Papa', 'Tata', 'La-la', 'Baba', 'Mama', 'Dada', 'Gaga' all have very clear articulations and
differences in sound and punch." `lab/syllables.html` shows each syllable three ways, to hear and see as
spectrograms: ours, the IPA chart's recording (Wikimedia Commons, CC BY-SA 3.0, fetched into `private/references/`,
never shipped or committed), and the author's own (recorded on the page into `private/voice/`, never committed).

- **The consonants were beside the voice, not in it**: a click or hiss played alongside a vowel. A "t" is mostly its
  breath through the mouth before the voice comes in (the voice onset time, about 40 ms in sung English; the one
  thing that tells "pa" from "ba"). Now: a small burst, the breath through the mouth in the consonant's shape, the
  buzz on the beat.
- **What the references show** (first look): the IPA chart's "t" is the unaspirated kind (French, Italian: right for
  Latin), so its "t" and "d" differ only a little; the author's English "t" will be aspirated. In both, the voice goes
  from silence to nearly full in about 5 ms, then brightens over the next 50 ms as the mouth opens: no swell.
- **Next:** measure each reference and the author's recordings (burst colour, hiss colour, the breath's length, how
  the mouth opens) and set the voice's consonants from them.

## 4. The approach: DDSP-lite (harmonic plus noise, learned from recordings)

- **Analysis (offline, Node):** for each recorded note, track the pitch, then measure each harmonic's level and the
  noise's spectrum over time. Summarise by pitch and loudness into small tables: the instrument's timbre as a function
  of (pitch, loudness), plus its attack, its breath and its vibrato habits. The tables are what ships (kilobytes), not
  the recordings.
- **Synthesis (an AudioWorklet):** a bank of harmonics plus filtered noise, driven by continuous pitch and loudness
  curves from the composer's phrasing (`sing()`: scoops, slides, vibrato, swells, falls). Slurs and bends are just the
  curves moving: no crossfading of separate notes.
- **The voice:** the same engine with the formant envelope learned from VocalSet per vowel, and the consonants as
  noise bursts and closures (step 1 of this already done, below).
- **Variation:** per-note micro-drift (pitch, timing, brightness by velocity); across a song, sound-design moves by
  section (the filter opening through a chorus, delay throws, an octave doubling at the end).

## 5. The audition bench

A lab page: each lead plays reference phrases; A/B current against candidate, blind, with ratings saved
(`/__lab/save`) so the author's ears decide. Reference phrases: public-domain tunes played literally (Rhapsody in
Blue's clarinet glissando, 1924; Bach; Greensleeves; St Louis Blues; Maple Leaf Rag), and **idiom studies** in
place of copyrighted ones (Layla, Ipanema): the gestures that make the instrument (a bend and release, a pre-bend, a
held note with finger vibrato, a hammer-on run; nylon chord-melody).

## 6. What Queen teaches (the author, 22 Nov)

"Freddie Mercury sings and then Brian May makes his guitar echo the sung pattern (and vice versa) — a lot of lead
solos borrow from the singer."

- **Echo and answer:** in the gap after a sung phrase, the lead guitar answers with its shape (rhythm, high point,
  fall), bending where the voice scooped; and the voice takes up a guitar riff.
- **The guitar borrows the voice's inflections:** scoops and slides become bends, vibrato becomes finger vibrato, a
  "t" a hard pick, a slur a hammer-on or slide.
- **The solo from the tune:** state the melody, then leave it; layered guitars in thirds as the stacked choir is.

## 7. The order

1. **The voice's words** (done 22 Nov): consonants kept through slurs and at word ends, new consonants (s, f, v, m, r)
   and endings (n, s), the closure before a stop, Latin stress on the beats, la-la/doo-bee/ooh mixed in; then the
   consonants by class, at a singer's loudness, the breath of p, t, k; the syllable bench (`lab/syllables.html`),
   waiting for the author's recordings.
2. The bench, and a diagnosis of each current lead on it.
3. The expression layer on the existing sampled leads (legato joins, scoops, bends, breath).
4. Idiomatic writing: an ornament pass by instrument.
5. **DDSP-lite** (first version done 22 Nov, while the author was out; see section 8).
6. The voice learned from VocalSet on the same engine (VocalSet is large, several GB: ask before downloading).
7. The electric guitar properly (string model, amp and cabinet, bends, feedback), then the Queen lessons.
8. **Rebalance the hook lists by the survey** (done 22 Nov): each style offers the leads its records use, and the
   mallets, plucked toys and chimes lead less except where they are the style's own (`USAGE` in `src/app/route.ts`;
   `usage.test.ts`). Across all styles: piano 5.6% → 10.6% of tunes, guitar 4.7% → 7.3%, sax 4.4% → 6.9%, synth lead
   2.4% → 3.5%, horns 1.7% → 2.9%; vibes, marimba, kalimba and harp together 20% → 11%; the voice about a third.
9. The rhythm section's organic variation (the author, 22 Nov: a rhythm guitarist "changing sounding or volume,
   doubling the rhythm occasionally or adding a more percussive element, or adding fills or runs").

## 8. DDSP-lite, first version (22 Nov)

- **Learning** (`tools/learn-timbre.py <set> <out.json>`): for each recorded note, the pitch tracked frame by frame;
  each of 48 harmonics' level (the median over the sustained middle, so the recording's vibrato averages out); the
  noise between the harmonics in ten bands (as each band's RMS against the strongest harmonic); and the onset, its
  first 150 ms in 5 ms steps (level, the first 12 harmonics, the noise). Learned from the CC0 sets: clarinet, sax,
  flute, violin, trumpet, trombone, harmonica (`public/models/`, about 800 KB together, against about 16 MB of
  recordings).
- **Playing** (`src/sound/worklets/harmonic.worklet.ts`, `src/sound/instruments/modelled.ts`): one continuous voice,
  additive harmonics plus band-filtered noise, its pitch (`frequency`, `detune`) and loudness (`amp`, `dynamic`)
  smooth curves; between recorded pitches the levels blend by harmonic number (a clarinet's odd harmonics stay odd),
  between loudness layers by dynamic (one layer: harder is brighter). A fresh note starts with the learned onset (a
  sample-accurate pulse, never a message); a slur moves the pitch with no new start; a tongued note in a line has a
  lighter onset; each onset is one of the three nearest recorded notes' in turn (round-robin), its departures fading to
  nothing over its last 40%, changing the colour only (its loudness is the learned level curve). The singer's phrasing drives it through the instrument's own playing (PLAYINGS); each note's bends
  on their own channel, cut where the next note starts.
- **Measured** (`lab/learned.html`, `npm run check:learned`, 30 checks): against the recordings at a recorded pitch,
  the first ten harmonics within 1.3–4.1 dB on average (trombone 1.5, trumpet 1.5, violin 1.5, flute 2.2, sax 3.2,
  clarinet 4.1, harmonica 0.5); in tune within a cent; as loud as the recorded instrument; a slur stays joined (no dip); each fresh
  note has its learned onset. `harmonic.test.ts` runs the worklet in Node across every range and dynamic.
- **In the app**: Advanced, *Lead sound*: Recorded (default) or Learned (experimental), for clarinet, sax, flute,
  violin and harmonica tunes (the horns keep their recordings: the learned voice plays one note at a time).
- **Found on the way**: the clarinet's top three recordings were a semitone below their label (relabelled 89).
- **The author's first listen (22 Nov, afternoon)**: clarinet "very good"; sax "lacks brass/depth" with "some hiss
  behind it"; flute "loses a little on the end sustain"; violin "lacks a little 'kick' from the striking of the string
  so it smoothes together instead of separating"; trumpet OK, "the consonant punch is slightly missing"; trombone
  (recorded too) artificial; harmonica "way too electric… slurring everything together". "Generally what feels like it
  is missing is consonant sound of the 'pop' of the string or the breath."
- **Second version (same day), each fix measured** (`tools/bench-learned.py` renders the worklet in Node and compares
  it with the recordings note by note; `check:learned` now 56 checks):
  - *The onset's loudness*: measured in 5 ms blocks (at least two cycles of the note) against where the note settles
    just after it, not the whole sustain's median (the sets fade, so every onset had been several dB loud: the sax a
    swell of 5-10 dB for 150 ms, then a sag). Attack shapes now within 0.3-1.6 dB of the recordings' (sax 6.4, trombone
    8.9 before).
  - *The onset's noise* (the bite, the blat, the breath): no longer turned down by the onset's own rising level (it was
    applied twice, 10-15 dB); learned for low notes too (below 180 Hz it had been left out: the trombone, the low sax).
    The violin's bite -7 dB against the recording's -4 (was -12); the harmonica's breath -21 against -18 (was -28).
  - *Brightness*: each harmonic's energy across its band, its power averaged over the sustain (the peak and the median
    had read a vibrato's upper harmonics several dB low: the low sax 8-10 dB short from 1.2 to 9.6 kHz, now about 2).
  - *The hiss*: noise measured by the median bin (vibrato's smear between harmonics had counted as breath), and the
    breath pulses with each cycle of the note, as a reed's does, heard in the note rather than behind it.
  - *Joining notes*: each player its own way when nothing glides (JOINS in `modelled.ts`): clarinet and flute slur; sax,
    trumpet and trombone tongue (the sound stops for ~22 ms); the violin changes bow; the harmonica breathes each note.
    A slur as written stays a slur on a trumpet (which can't glide).
  - *Release*: from the recordings' tails (about 0.11 s; the first version died twice as fast: the flute's "end").
- **Not yet**: release learned per note (the sets are faded); learned vibrato habits (rate and width by instrument, measured rather than set); the noise's own movement; more
  instruments (the voice from VocalSet); a DDSP model trial alongside for comparison.

## 9. The learned network: the model's second attempt (22 Nov, evening)

The author on headphones: the learned instruments were "one-dimensional… one note synthesized without the natural
harmonics in the noise"; asked for "a minimal neural network (say three layers)… to allow the cross-variance and
second and third order effects to shape the sound".

- **Learning** (`tools/train-timbre-net.py`, from the University of Iowa's real players, `private/training/iowa/`,
  free for any project): every frame of every note (2.5 ms through the first 100 ms, then 10 ms), its pitch tracked,
  64 harmonics' levels by band energy, 12 noise bands (the median bin between the harmonics; above the last harmonic, a
  band's whole energy).
  - A network, 7 → 64 → 64 → 76 (tanh, ~9,500 weights), learns the **colour**: from pitch, log time since the note
    began, how fast the pitch moves (over 20 and 80 ms: a vibrato's swing moves the colour), and three latents.
  - A table learns the attack's **loudness** every 2.5 ms over 300 ms (a weighted median by pitch: one network had
    softened the real rise).
  - The latents are fitted per frame (generative latent optimisation), kept small and smooth; played as each note's
    own offset (a learned round-robin) plus a slow random walk, at the size the bench sets (a held note moves as the
    real ones do: 0.2-0.35 dB).
- **Playing**: the worklet runs the network every 128 samples; the walk moves the harmonics, not the noise (it had
  swung the quiet low bands into a rumble); the colour renormalised so the table alone sets the loudness. Noise bands
  are two band-passes in series (one fell 6 dB an octave and leaked under high notes and into the top); only bands well
  above the note pulse with it.
- **Found on the way**: the harmonics had been measured 6 dB low against the noise (the padding counted twice), and
  notes under ~235 Hz had no gaps between harmonics in a 1024-sample window (no noise at all): both fixed, both made
  the instruments breathier than the real.
- **Measured** (`check:learned`, 81 checks; the bench script in the session: attack, bands, the life): in tune within
  a cent, as loud as the recorded, joins as the player's; held-out notes' colour within 3.7 (trumpet) to 7.7 (violin) dB
  weighted. **Not yet heard by the author.** In `lab/learned.html`: Learned (network) beside Recorded, Learned (table),
  Real.
- **Next, if it earns it**: the real attack crossfaded in; a body and room response; the residual (the recording's own
  breath) in place of band noise; the harmonica (no Iowa set).

### The cello, oboe and French horn (23 Nov, overnight)

Networks learned from Iowa's players (cello 48 notes, oboe 18, horn 22, all ff; held out: horn 4.3 dB weighted, oboe
6.3 with only 3 held out, cello 7.0, beside the trumpet's 3.7 and the violin's 7.7), real attacks (18, 10, 12), no
recordings of their own: learned only, whatever Lead sound says (`LEARNED_ONLY` in session.ts). The cello bows and
slides, the oboe tongues with a fine vibrato, the horn tongues, scoops, never falls. Levelled against a neighbour
with recordings (the violin, clarinet, trumpet: within 0.2 LU); against real notes (ones it learned from) within 5.0,
5.3 and 1.3 dB over the first ten harmonics. Offered in furniture music (cello, oboe), the celtic air and French
chanson (cello), the soul ballad (horn), and in Hook sound. `check:learned` 112 of 112; check:sketch renders each in a
whole piece (the tune where the clarinet or violin sits in the same style). **Not yet heard by the author.**

## 10. Guitars (22 Nov, late): the plan and its first steps

The author: "Can we extend these ideas to guitars… several types of rhythm guitar and lead guitar"; then ukulele, banjo
and slide for folk and country. No free set has guitars (VCSL, VSCO); Iowa has a classical guitar (chromatic runs per
string at pp, mf, ff), and Wikimedia Commons has real players to compare (private/references/instruments/guitar/:
Spanish and classical, flamenco ca. 1930, acoustic, blues, jazz, electric).

1. **Picks** (done): each note takes the next of three picks of its string (a quarter of fresh noise in the burst).
2. **Rhythm types** (done, 23 Nov): a style's guitar part can be played more than one way, as different bands in a
   genre play it, chosen by the piece's seed so the composer and the sound agree (`RHYTHMS` in
   `src/families/rhythm.ts`). Country: the strum, boom-chick (the bass note on one and three, the chord brushed on two
   and four, "boom-chicka" when loud) or Travis picking (the thumb alternating two bass strings, the fingers pinching
   the top strings between). Reggae: the skank (a short chop on two and four on the top strings, damped at once; the
   "chk-a" when loud). Pub folk: the banjo's reel, its forward roll (thumb, index, middle round three strings and a
   high drone, the thumb's notes falling 3 + 3 + 2), a ukulele (re-entrant G C E A, the open shapes: C 0003, G 0232,
   F 2010, Am 2000, never a semitone rub; the island strum) or an acoustic reel. The jig: the banjo roll some of the
   time. The chansons: a nylon-string arpeggio (up the strings and back, each left ringing). British beat: a jangled
   arpeggio. Britpop and grunge: metal's tight palm-muted 8ths on a power chord. Each part levelled against the
   style's own (`check:guitar`, within 3 LU); the banjo compressed as the ukulele is (its rolls clipped).
3. **Lead types** (done, first version): `GuitarLead` in `guitar.ts`, chosen per style (`STYLE_GUITAR_LEAD`):
   blues-rock (bends up into long notes, wide vibrato, some double stops), metal (quick bends, fast vibrato), country
   (a Telecaster's twang; half and whole-step bends, double stops on the composer's chord tone below), slide (glides
   into each note, wide slow vibrato; country one piece in three), jazz (a jazz box: no bends, legato), nylon (the
   Spanish guitar: bossa, reggaeton, trap, chanson), acoustic. All hammer on and pull off small slurs. New tones:
   twang, jazz, nylon, ukulele. `check:guitar` 53 checks.
4. **Tone** (done, 23 Nov): the strings learned from a real guitar. `tools/learn-guitar.py` splits Iowa's classical
   guitar runs (every string, mf and ff: 233 notes) into notes and measures, for each, the 60 dB decay of its first 16
   harmonics and their levels 0.1 s after the pluck (the body and where it was plucked together), and writes them per
   pitch, every 3 semitones, to `src/sound/instruments/guitar-learned.ts`. The plain Karplus–Strong string lost every
   harmonic at nearly the same rate (a low B♭'s fundamental and 8th harmonic both about 3.4 s; the real guitar's 9.6
   and 2.9) and started with a flat spectrum (its 2nd harmonic 18 dB over the fundamental at E3, the real one's 10
   under). The learned string (`learnedStringBuffer`): its loop filter is a loss for every harmonic alike and a one-pole
   low-pass for the top (which loses more the higher it goes and levels off, and never gains, so never rings on),
   fitted note by note to the measured decays on a log scale, the line shortened by the low-pass's delay so it stays in
   tune (within 1.1 cents, low E to the 20th fret); its first period is the harmonics at their measured levels taken
   back to the pluck by their decays. The string is linear, so shaping what it starts with is the same as filtering
   what comes out: the body comes with it. The acoustic, nylon and ukulele play it with the measured body (a steel
   string rings a third longer than the nylon, and is brighter by up to 3 dB an octave to 5 kHz); the electrics and
   the banjo play its decays with a picked string's own spectrum (−6 dB an octave, the comb of a pick a seventh of the
   way along); the basses keep the plain string. Notes are levelled by their first quarter second, not their peak.
   `tools/bench-guitar.py` compares harmonic by harmonic (now within measurement noise: at E3 the fundamental 5.9 s
   against the real 6.1, the 2nd harmonic −9.3 dB against −9.6); `tests/unit/guitar-strings.test.ts`.
   The real pluck (23 Nov, night): `tools/make-plucks.py` takes each Iowa note's first 80 ms with its harmonics, the
   open strings' (they ring in sympathy) and everything under 120 Hz taken out: what is left is the nail's click, at
   7-11 kHz, falling 25-35 dB in 60 ms, about 45 dB under a low note and 15 under a high one. The most click-like of
   each 3 semitones goes to `public/models/plucks/` (56 KB), played under each wooden guitar's note at the real
   proportion, past the cabinet's top cut. Measuring it showed the learned string's attack too bright (8 dB of its
   first 15 ms above 6 kHz against the real guitar's ~21): its top harmonics are now taken back to the pluck by at most
   4 dB, and the click supplies the rest. Every tone re-levelled from the lab's measurements. Not crossfading whole
   real attacks in (as the winds have): a pluck's attack and its ring share their phase, so the two would comb. Amp
   and speaker models unchanged.

## 11. Two singers, and singing as people do (24 Nov)

The author, trying the voice on reggae: "The vocal is always in a higher register… too high"; then "the high singer
hits soprano, which compared to typical pop-singers gets higher than they would sing", and "many pop singers waver
around the pitch or struggle at the ends of their ranges".

- **Two bodies** (`BODIES` in `src/sound/instruments/voice.ts`): the high singer (a pop alto) and the low (a tenor,
  an octave down, the formants scaled to 0.84, less breath, a narrower vibrato). Each style has its own; Vocal clicked
  again swaps. Heard: "really improves the guitar bands - the Latin-sung starts to sound like actual singing".
- **The sung range** (`src/compose/range.ts`): a tune for a singer is written four semitones under an instrument's.
- **Human pitch** (`humanPitch`): found, settled, strained flat high, wobbling low; `trained` for the classical styles.
- **Next**: the same range for lead instruments in the pop styles (the author: it "may also help… avoiding the
  squeakies"); chord-written choir parts; the consonants round.

## 12. The lead's range, and picking (24 Nov)

- **The range** replaces the fixed sung range of section 11: a slider, pop to opera / instrumental, for every lead.
- **Picking** (the author: the lead guitar has slurs and bends but "can still sound mechanical at the level of basic
  plucks"). Every pluck had started at full level on the same spectrum, over the note before still ringing. Now: down
  and up strokes in turn, the first of a phrase dug into; a place along the string for each (4.6 to 8.6 parts); the
  pick resting on the string, so the note before stops as it lands (−18 dB, it was 0); a rise of 1–3 ms; a hard pluck
  sharp by some 14 cents, settling in a tenth of a second; a hammer-on unpicked and duller, a pull-off in between; the
  string's second swing 1–2 cents apart; an electric's pick noise. Not yet: fret and position noises, the hand's damping
  of the other strings, rhythm guitars.

## 13. The spoken pluck, to be chosen by ear (24 Nov)

The author on the metal lead: "not an amp problem, but a 'plucking' problem - the pluck itself lacks nuance or feel which
would give it a more vocal feel by varying the attack". Measured (`check:guitar-listen`): one note struck eight ways
(t, l, b, d, soft and hard) through the metal amp differed by 1.4 dB in the brightness of its first 60 ms: the composer's
consonants never reached the guitar, and the compressor before the amp held in what difference there was. The candidate,
'spoken' (`Touch`): the consonant is how the string is struck (dug: choked, bright, spiking; touched: dark, late,
blooming; struck), the vowel where the tone opens to (the pickup's filter moves as a mouth does), rakes into phrase
starts, squeals on long hard notes in metal, less compression; 3.1 dB (light) and 6.7 (strong). Not in the app until the
author has listened.

### What the author chose (24 Nov)

Connection first: "B is better… more connected"; the pick's landing (−18 dB before each note) had cut the line up, so
'picked' is out. Note by note, the light version of each gesture, the touched notes nearer the plain one. One option
"too ornate - however a little bit of ornamentation is good at times (like a throw)": 'played', the app's now
(`Touch`), places its rakes and squeals by the song (`flourishAt`). Acoustic: "the bigger reverb sound from the guitar
box and co-vibrating strings" (`boxBuffer`). Country "plasticky", jazz "electronic": a pickup at a place on the string.
The string question went unanswered.

## 14. Singers in their own register, the pair, and how they sing (24 Nov)

A singer is never moved an octave to fit a tune (the high one, put down, sounded like the low): their easy range is
widened to it instead (`atHome`). The pair (`Duet`) sings an octave apart. A voice sings oohs and aahs alone, la-la,
scat, or Latin-like words, plain or sung (the menu under Variation). Tried by measurement and waiting for an ear: how
far under the mix the leads sit (STATUS).

## 15. The tune's rhythms, its entries, the rasp and the answers (25 Nov)

Rhythms by style are in `src/compose/feels.ts` (heard: "the triplets are adding more interest"; none in Anthem). Entries: `entryOf` in
players.ts. 74% of tunes had started on the one and 98% of phrases where the one before had; after, about 70% of the phrases in middle choruses
come in as written. Not heard. The singer's rasp (`Palette.voiceGrit`, nine styles) was "too much fuzz" and lifted the consonants: a 3.6 kHz
low-pass, hisses eased 1.6-2 dB, the backing group without its s's; to be reviewed by ear. Answers: see STATUS.

## 16. The voice produced as a pop vocal (16 Dec)

After "this is still the weakest part of the sound… lacking something somewhere". `src/sound/fx/vocal.ts`, `SoundOptions.produced` (0–1,
`Steering.produced`), only for the sung lead (`hook: 'voice'`):

- **A channel strip before the hook rider** (so the rider still holds the lead against the band): 300 Hz down 2 dB; the voice raised 14 dB
  into a compressor (threshold −12 to −20, ratio 2 to 4: about 5 dB off the peaks light, 8 full) and a soft saturator, then lowered (less
  1.5 dB at full, the make-up); presence +3.5 dB at 3 kHz; the esses −3 dB at 7 kHz (a fixed cut: Web Audio's compressor can't listen to the
  esses alone); air +1.5 dB above 10 kHz. Web Audio's compressor adds its own make-up gain (up to 12 dB): undone, or the lead rose 6 LU.
- **A plate:** a short bright reverb (1.1 s) close behind the voice, with less of the long reverb and the steady echo. Lite: the main reverb.
- **The full setting adds a double in the choruses** (a second singer a 19 ms behind, 7 cents up, 6 dB under, to one side; after the rider,
  which had pulled the lead down 3 LU when it heard the double) and **echo throws** (a clean dotted-eighth echo off the word held at the end
  of the chorus's eighth bar). Not on Lite (the double), nor for the pair.
- **Measured** (five styles, the singer alone, the verse into the chorus): presence (2–5 kHz) up 1.4 to 2.0 dB at full; peak to loudness
  down 0.8 to 2.4 dB in three styles, up 0.8 to 1.4 in Britpop and country (the plate and the throws add peaks); the lead against the mix
  within −1.2 to +0.9 LU of where it was. `?measure=1` on the lab page.
- Heard blind (`vocal-v1.json`): best light 3 of 5 (Britpop, Euro-disco, country), as sung 2 (Motown, soul ballad), full 0. The author was
  "reacting a bit to the style… some a bit dull and shuffly with wah sounds - I'm hearing the watermark": not a clear verdict on the
  production.

## 17. The voice itself, as a person's (16 Dec)

The author: "Let's do the voice itself then. My aim is just to listen to sets rather than the lab/ stuff because I find the lab bits really
difficult to distinguish, but I hear more clearly over repeated listening to a mix of music strangely enough." Built (16 Dec), on in the app,
`?voice=old` for the voice as it was (`voiceSource` in `voice.ts`). Four things a real voice does that the buzz through three resonances
didn't:
- **The breath carried by the folds' pulses**: the air beats with the note (amplitude-modulated at its pitch), so it sits in the voice
  instead of a steady hiss beside it.
- **The brightness moving with the note**: 8 dB softer above 1.5 kHz as it starts, open by about a tenth of a second, a dB or two brighter
  as a held note goes on (more where it swells), relaxing as it lets go. Measured: +3.0 dB above 1.5 kHz from the start to the held note
  (was −0.1).
- **Jitter and shimmer** on every note, not only held ones: the pitch never quite steady (5.3 cents rms, lowpassed at 45 Hz), the level a
  fraction of a dB.
- **A fourth and fifth resonance** (about 3.5 and 4.5 kHz), where a fixed lift stood in. Measured on a sung "ah": the voice had almost
  nothing above 3 kHz, 53 dB under its whole at 3–4.5 kHz; now 40 dB under (+13 dB, the presence of a voice); above 6 kHz unchanged.
Level kept: as loud as the soft pluck (−0.3 LU); above the band in Britpop, Euro pop, the soul ballad and country, the same to 0.1 dB with
the old voice and the new. *Not heard.* What to listen for over a set: a voice less muffled and less steady, words a little clearer.

## 18. The voice learned from VocalSet: stage 1, its vowels and its buzz (16 Dec)

The author: "Do the rhyme by vowel and the verse words and then VocalSet. I'm assuming we use VocalSet for modelling of voices, not directly
for the voices they have? I think this is worth following through completely." Yes: modelling. [VocalSet](https://zenodo.org/records/1442513)
(Wilkins, Seetharaman, Wahl, Pardo; Northwestern University, 2018; CC BY 4.0): 20 trained singers (11 women, 9 men), 3,613 recordings, 8.8
hours, downloaded by the author through the browser (Zenodo refuses scripts), unpacked into `private/training/vocalset/` (git-ignored). No
recording is played or shipped; only averages across the singers are kept, and the singer's own voice is never the target.

- **Measured** (`tools/learn-voice.py`, 1,584 recordings of long tones, scales and arpeggios on five vowels; numpy YIN for the pitch,
  harmonics to 8 kHz in 1/6-octave bands, each singer's median first): `docs/feasibility/voice/vocalset.json`, the envelope of each vowel by
  sex, loudness and register; how the top falls with loudness; the noise in the voice (HNR 35–43 dB); the vibrato (women 5.8 Hz, about
  ±110 cents; men 5.3 Hz, about ±80 cents, from the vibrato takes).
- **Fitted** (`tools/fit-voice.py`): the voice modelled as `voice.ts` makes it (the buzz, five lowpass resonances, the lift above) and each
  vowel's five resonances, its lift and the buzz's fall fitted to the singers' middle octave at three loudnesses, women and men apart. Mean
  error across the bands: women 7.6 → 2.4 dB where fitted, 8.8 → 4.6 on the low and high octaves held back; men 12.4 → 4.9 and 12.1 → 5.1.
  Written to `src/sound/instruments/voice-learned.ts` (don't edit; run the tool).
- **In the app**, with the person's voice (LEADS 17), `?voice=old` for both off: the sung vowels' resonances learned (the consonants'
  shapes and the hum still set by hand), the buzz flatter (1/k^1.0 soft, 1/k^0.5 full; was 1.7 and 1.05), the top as a real singer's:
  3–4.5 kHz −25.7 dB of the whole on an "ah" (singers −22.5; LEADS 17 had −40, the voice before it −53).
- **Two levels it needed.** The flatter full wave, normalised to its peak, carries 7.7 dB less than the soft one (the old pair 2.4 dB): a
  singer pushing harder got quieter, Euro pop's lead 7 dB further under the band. The full wave now raised to the old pair's balance. And
  the lift above 3.2 kHz counted in levelling each note, where the highest notes (above any VocalSet singer's) stood 4 dB out. "s" and
  "sh" 4 dB up, as the vowels now fill the band they sit in.
- **Checked:** check:voices 113 (presence now judged against the singers', within 5 dB); as loud as the soft pluck (+0.1 LU high, −0.0
  low); even F3–F6 5.8 LU. Above the band, ridden, old → new: Britpop −3.7 → −2.2, country −2.3 → −2.1, the soul ballad −2.0 → −2.0, Euro
  pop −2.0 → −2.9 (unridden it sits 5 dB lower than the old voice did, so the rider works harder there; not chased further).
- **Not used, and why:** VocalSet's vibrato is a trained classical singer's, two to five times as wide as a pop singer's; the voice keeps
  its own. A wider fit (bounds opened) wanted an even flatter buzz (women 1.76/0.2, men 0.5/0.2) and the lift at its limit, 1.7 and 1.3 dB
  closer: held back as the edge of what the model can do, not a voice. *Not heard.*

**Who sings it:** the lead, the pair, the backing singers (the answers, the oohs under the lead, the choir in parts in eleven styles), all
one `Voice`; and the choir pad, brought across too (its level kept: as loud as the saw pad, −0.0 LU). Not the talk box (a synthesiser through
a mouth, robotic on purpose), nor the other leads: they borrow the singer's moves, not its throat.

**Stage 2: a learned voice (16 Dec).** Lead sound: Learned, with a singer: a network, as the cello's and the oboe's, taught by VocalSet's
singers, plays the vowels; the consonants are the synthesised voice's (`consonantNoise`), cut into the line where the mouth closes; the
singer's moves bend its pitch (`src/sound/instruments/voice-net.ts`). Two networks, a woman's (9 singers, 1,471 notes) and a man's (11
singers, 3,134 notes), from the long tones and the slow scales and arpeggios (`tools/train-voice-net.py`); two more inputs than an
instrument's, the vowel (five weights: the mouth glides from one to the next as they move) and how loud the singer is. One singer of each
held out: error 7.2 dB (women; 6.3 on those learned from), 8.1 (men; 7.1), weighted as the instruments' are. Its latents (a note's own
life) held at rest: free, they could take up the vowel itself. The worklet has six control inputs (c0-c5) for any network that names them.
- **Checked** (check:voices, 123): as loud as the soft pluck (+0.2, −0.2 LU), in tune (−0.6, −0.4 cents), the vowels apart by power
  (a woman's "oo" 439 Hz, "ee" 594, "ah" 981; a man's 415, 627, 666), "s" 11 dB under its vowel. In songs (`lab/sketch.html?learned=1`),
  ridden above the band: Britpop −2.5, Euro pop −3.3, country −2.0, the soul ballad −2.0, Motown −2.1; all at −14 LUFS.
- **The rasp** (16 Dec, later): a style's own (voiceGrit) on the notes pushed hardest, as the synthesised voice's, added beside the clean
  voice in the band a rasp is heard in (1.2-5 kHz): energy above 1.5 kHz ×1.6 (women) and ×1.4 (men) on pushed notes, +0.3 and −0.7 LU.
  (First crossfaded in, through the synthesised voice's 3.6 kHz fizz filter: that dulled the learned top, ×0.7.)
- **Not yet:** the pair (the duet keeps the synthesised voice), the singer's breath between
  phrases, real attacks. The lab's vowel test by amplitude-weighted centroid read the learned voice's breath and quiet top as brightness
  (its "oo" 1,134 Hz): judged by power instead. *Not heard.* To hear it: Advanced, Lead sound: Learned, in styles with a singer.

## 19. The electric guitars' strings, learned from NSynth (16 Dec)

The author: "I think we will do the guitars too." NSynth (Google Inc., CC BY 4.0): its small sets held only two electric guitars, so the
author chose the 23.8 GB training set, streamed through `tar` keeping only the electric guitar notes (16,805 notes, 2.3 GB, in
`private/training/nsynth/`, git-ignored). Recorded at 16 kHz: nothing above 8 kHz is in it.

- **Measured** (`tools/learn-electric.py`, as `learn-guitar.py` measures the classical guitar): 8,543 notes from 47 electric guitars,
  pitches 40-88, velocity 50 and up; per pitch every 3 semitones, each of the first 16 harmonics' 60 dB decay, its level 0.1 s after the
  pick, and the pick's lift (its first 40 ms against 0.1-0.2 s). Medians across the guitars (`docs/feasibility/guitar/electric.json`).
- **What it changed:** the electric tones (clean, jangle, crunch, drive, twang, jazz) had played the classical guitar's decays, a third
  longer. An electric rings much longer: the fundamental E3 12.4 s (was 8.1), E4 9.1 (4.9), E5 6.5 (2.1), its upper harmonics too. Its
  levels are the guitars' own (the pick's place and the pickup moved from theirs, as before). Its pick is a layer of its own, the measured
  lift (upper harmonics 4-9 dB, the fundamental 1-3) dying in about 25 ms, left off a hammer-on: taken back by such long decays, a picked
  note had started as softly as a hammer-on.
- **Checked:** check:guitar 95, check:guitar-listen 35. "A hammer-on isn't picked" asked 4 dB less top than a picked note; the old
  string's fast-dying top, taken back to the pick, had started up to 20 dB bright. The measured guitars' pick comes to about 3 dB over
  that check's 20 ms: the electric's bar is now 2 dB (measured 2.7), the acoustic's still 4. In songs (Britpop, grunge, metal, funk,
  country) the tune above the band, the loudness and the limiter within 0.2 dB of before. `?guitar=old` for the electrics as they were.
  *Not heard.*
- **Not done:** a learned network for an overdriven, sustained lead (NSynth's are plucked, clean or nearly); the amps are as they were.

**Heard (16 Dec, in sets on the live site):** the author: "The vocal low sounds very synthesized and not nice. The high voice has too much breaths in it instead of holding a note - much too much clipping/clicking. Doesn't sound normal at all - was better in older versions. Has too much similarity to a saxophone than a voice… We had it better before." The voice before 16 Dec is the default again (`voiceSource.human`
false); the voice made a person's (17) and fitted to VocalSet (18) stays behind `?voice=new`. Not yet known which of its parts the ear
objects to: the breath carried in each pulse and the jitter and shimmer (17) are the likeliest for "breaths… clicking"; the flatter buzz
and fitted resonances (18) for "saxophone". The learned voice (Lead sound: Learned) is unchanged and was not part of what was heard.

**Heard again (16 Dec, comparing `?voice=old` and the new voice):** the author: "The new voices seem to be trying to do too much work. In a phrase or run of notes, the voice tends to hold the notes cleaner, then adds breaths and tremors as the breath gives out. And it scats from the tongue or mouth clicks more than breath-stops that a wind-instrument would use. Not sure if we can use this cycle of new vocals without better control or more diagnosis - it's made the sound more artificial even though it's supposed to be more natural."
Measured against the code: the new voice put its breath in the pulse, jitter, shimmer and the dark-then-blooming start on *every* note at
the same amount, first note of a phrase to last; and its hisses ×1.6, its stops noise bursts. A real singer: clean first, the breath and
tremor rising as a phrase runs out of breath; stops made with the breath. **If it is tried again:** clean by default, the texture growing
through a phrase and on a long last note (by the phrase, as every other variation here); softer, breathier stops and the hisses as the
old voice's; and each part (breath, jitter and shimmer, the bloom, the VocalSet vowels) behind its own switch to be heard alone. Parked
until the author asks.

## 20. The old voice, layer by layer (17 Dec)

The author: "I want a better lead voice but we seem to have over-embellished. Is there a mid-point closer to the old vocal style which was
OK, but with an overlay of natural voice type sounds to bring out a more organic feel?"; "we might actually need some lab/ work on this to
find out what works and what doesn't. Both short and longer phrases and the kick of something from a chorus. Base is the old voice"; and
"how it sounds without music - just the rhythm and sounds of the voice… then add music but no instruments (eg acapella or solo singing),
then we can layer in musical background and call-and-respond… lead voice over a choir. It would then allow the voice work to be done
without the distraction of other instrumentation that catches my ear."

- **Four layers over the old voice** (`voiceLayers` in `voice.ts`, all off; the lead singer only), placed by the breath rather than on
  every note: *inhale*, a breath taken in a rest of 0.35 s or more before a phrase (three phrases in four; fuller with more time and
  before a loud note); *tire*, from two seconds into a phrase without a breath, its long notes carry more air and waver a little (about
  4 cents and 0.4 dB rms at most), growing through the note; *stops*, the t, k, p (and b, d, g) bursts and the tongue's ticks halved, a
  final t, k or p closed on a puff of breath, notes let go less abruptly; *release*, a note of half a second or more let go on a breath.
- **`/lab/voice-layers.html`** (`check:voice-layers`, 7): eight blind pairs, the old voice against it with one layer, for each layer
  a high singer (Soul ballad) and a low one (Britpop), half with the layer first; each heard in steps: the voice alone, voice and the
  beat, the voices only (a cappella: the backing singers and, in a later chorus, the choir), the voices and the beat, the whole band;
  from the verse into the chorus or the last chorus. A word can be noted with each choice. Then all four layers to turn on and off on
  four songs. Saved to `docs/feasibility/listening/voice-layers-v1.json`.
- **Measured** (`?measure=1`, the singer alone, layer on against off, about 40 s of each song): the inhale's loudest 50 ms 14-25 dB
  under the voice's typical level (at first level with it: brought down 17 dB), 0-7 breaths a song (Motown 7, Country none: its rests are
  short); release 7-10 dB under; stops 25-48 dB of the voice's energy (few stops in the soul ballad). Tire's difference is mostly its
  pitch moving, so its level can't be read this way. Songs unchanged with the layers off (−14 LUFS; the tune ridden as before).
- To make this work, a render's trims now apply at once at its start (they had faded in over its first few tenths of a second: the band
  blipped under "the voice alone"); and a trim for the instruments' answers alone (`accents`), for the a cappella.
- **Limits:** in the app notes are handed over only 0.25 s ahead, so an inhale there would be cut to about 0.2 s (the lab renders whole
  pieces ahead); not yet in the app. A spoken or chanted voice (a poem's rhythm, the author's first step) is not built: the voice alone
  here still sings. *Not heard.*

**Round one heard (17 Dec, `voice-layers-v1.json`):** with the layer / without: the inhale 1/1, tiring 2/0, breath-stops 0/2, the release
1/0 (one "no difference"). The notes, every pair: "too pure/on the nose… needs some texture", "too flutey - no depth", "very like a horn, or
someone singing into a bottle", "the verb in the voice dominates and is horribly regular - like using a mute on a trumpet", "singing through
a pipe or drum". The layers sit on a base tone the ear doesn't take for a voice.

**19 Dec: a style of it.** The author: "I'd like to do 9 - particularly the style build on voice and rhythm". Voices and hands
(`families/voices.ts`) follows the order above: the voice alone, then the voices with hands and feet (stomps on a cajón's bass, claps),
call and response with a group, a choir growing under the chorus, the voices alone again before the end. The verse is half-spoken and
told as a story (persona `spoken`, `tells`). It lets the voice be heard "without the distraction of other instrumentation". *Not heard.*

## 21. The base tone: the singer's formant (17 Dec)

The author: "Done the voice tests, but really neither of them are hitting the spot. There is something deeper going on with the sound. High vocals sound like a flute. And low vocals sound like trumpets or voices echoing down a drain pipe. I'm not getting enough that makes the base sound resemble a voice."

- **Measured** (the old voice's resonances in `tools/fit-voice.py`'s model, then the voice as rendered, held ah/ee/oo at two middle
  pitches, against VocalSet's singers in the same bands): the old voice has almost nothing above 2.4 kHz, where every trained voice has a
  band of resonance (the singer's formant, about 2.5-3 kHz). Rendered: the high singer 25 dB short at 2.4-3.6 kHz, 43 at 3.6-5; the low
  singer 51 and 56, and 24 short already at 1.2-2.4 kHz (all his sound low and narrow: "down a drain pipe"). Error against the singers
  17.7 dB (high), 21.6 (low).
- **Not the fundamental:** on high notes real sopranos are mostly fundamental too (70-90% of the energy at 500-800 Hz, VocalSet); the
  old voice's 53-99% isn't what makes it a flute; its missing top is. A planned second fix ("high notes") was dropped on this measure.
- **Built** (`voiceTone.presence`, off; `PRESENCE` in `voice.ts`): one band beside the three resonances (in parallel, as a formant
  synthesiser adds its upper formants), fitted to the singers (centre, width, level; no narrower than the voice's own): a woman's 3,050 Hz,
  Q 2.8; a man's 2,600 Hz, Q 5. Rendered: error 17.7 to 5.1 dB (high), 21.6 to 6.6 (low); by region within about 5 dB of the singers from
  150 Hz to 5 kHz, except the low singer's 600-1200 Hz (6 short) and the high singer's 5-6.5 kHz (10 over). Loudness unchanged (within
  0.1 dB: the band carries little of the energy, as in real singers). The lead and backing voices; not the choir pad.
- **Lab, round two** (`/lab/voice-layers.html`, `voice-layers-v2`): four blind pairs, the old voice against it with the ring (Soul ballad and
  Motown high, Britpop and Country low); the ring and the four layers to combine freely. `?measure=1&only=tone` measures the tone.
  *Not heard.*
- **Where it goes next, in the author's words:** "The natural voice contains a shimmer of breath in it and variation (our noise-sheet) and a little bit of hum (possibly drone) from the sound reverberating in the mouth/head as it is released. It then varies over time so the end has more shimmer and variation. Into this it gets its consonant sounds and rhythm/scat beat that can change the shape of the sound much more than an instrument does - it can't be 'pure' as such but it can be stretched and pushed, so it feels like a singer is trying to be 'pure' but that purity varies by their own physicalness, and then it is modified to give punch and rhythmic hits and glides and verberation according to the words." Of that: the ring is the "hum… reverberating in the mouth/head" part of the tone;
  the shimmer and variation growing to the end of a note is what tiring does over a phrase, which could also be within a long note; the
  consonants shaping the sound more than an instrument's is the next after that. Taken one at a time, each heard on the voice alone.

**Round two heard (17 Dec, `voice-layers-v2.json`):** the ring chosen in 3 of 4 (Soul ballad, Motown, Britpop; Country the old voice).
The author: "Getting better, but not yet there. The low voice is more off than the high voice." Notes: Motown with it "more human like. A
bit of scratchy tape to it, but more natural"; Britpop "still a very even pipe-y sound which is very machine like - almost like singing
over a lawnmower chugging away very evenly"; Country "still trumpet-y. The breathiness of A [the old] is better. B is heading too much to a
cello/trumpet cross."

**Measured again** (the tone measure now at men's pitches, 131 and 175 Hz, and from 100 Hz, where his fundamental is; my first test had
sung him at 82 and 110 Hz against men singing 131-260): his fundamental carried 47% of the sound (−3.3 dB of the whole), VocalSet's men's
about 11% (−9.7); the woman's about right (−2.0 against −3.2). And VocalSet's harmonics-to-noise (1-5 kHz): the old low voice 58.0 dB
against men's 39.2, far cleaner than any singer (machine-even); with the ring the breath came through it, 30-32 dB, 7-12 dB noisier than
the singers (the "scratchy tape").

- **Built** (`voiceTone.chest`, `voiceTone.breath`, off): the low singer's buzz under a low shelf (−15 dB at 1.4 times the note), made
  up to his loudness (×1.85), the ring brought down with it (×0.55, it stood 4-12 dB over the men once the boom was gone); the breath sent
  to the ring at its own level (a woman's 0.26 of it, a man's 0.44, lifted with his make-up). Rendered: the low singer's error against
  the men 21.1 (old) to 5.1 (ring) to 4.5 dB, within about 1 dB of them in every region from 100 Hz to 3.6 kHz (3.6-5 kHz 7.5 over);
  fundamental −9.1 dB (men −9.7); harmonics-to-noise 40.3 (men 39.2); loudness +0.1 LU. The high singer: harmonics-to-noise 38.9
  (women 41.9), the rest as with the ring.
- **Lab, round three** (`voice-layers-v3`): four blind pairs, the ring against the ring with the low end and breath matched; the parts
  apart in free play. *Not heard.*
- Not yet touched: the buzz's own pulses are identical cycle to cycle (VocalSet has no measure of that here); if the lawnmower stays,
  that is next.

**Round three heard (17 Dec, `voice-layers-v3.json`):** the low end and breath matched chosen in 3 of 4 (Soul ballad, Britpop, Country;
Motown the ring alone). The author: "Low voice is a bit better than it was, but still has vibraphone elements. Started to hear a few clicks
and moving to higher notes drifts towards being more artificial." Notes: Soul ballad "more like a boy soprano"; Britpop "A booms and
vibraphones. Can hear the clicks in the sound which don't feel connected to the voice… The breath is clicking but less than A"; Country
"B has less trumpet, but a bit of gregorian chant - as the note gets higher it drifts away soundwise."

- **Higher notes, the tone:** measured at the singers' low, middle and high ranges, the error against them about 5 dB in all three for
  both singers: the steady tone doesn't drift. Not yet found what does.
- **The wobble (a vibraphone's tremolo?), measured backwards from my guess:** the loudness at the vibrato's rate (3.5-8 Hz, dB rms)
  in VocalSet's singers (private recordings, measured, never played): with vibrato women 1.06, men 0.86; singing straight about 0.5. Ours,
  a held note with full vibrato: 0.13-0.29 (high), 0.12-0.19 (low). Steadier than a singer holding a straight note: the voice is too
  regular here as well (as in its harmonics-to-noise, 58 against 39 dB). Not yet changed.
- **The clicks, found:** above 2 kHz the low voice comes as one tick a pulse (its harmonics all start each cycle together): a held ah at
  110 Hz, nearly every pulse counted as a click (a 2 ms frame 12 dB over the 60 ms around it), its top's loudest 2 ms in each 10 ms 25 dB
  over the quietest (old voice), 28 matched. VocalSet's long tones under the same count: no clicks; 3.1 dB (men), 1.0 (women). In songs, on
  vowels alone (no consonants), 26-62 a minute in the old voice, 160-240 matched: the breath and boom had masked them.
- **Built** (`voiceTone.smooth`, off): the buzz's harmonics above about 1.5 kHz started at their own fixed phases, as a throat and mouth
  smear them; each harmonic as strong as before. Clicks 0 on held notes, 0-3 a minute in songs; the top 3.4-5.0 dB within the cycle
  (men 3.1); the tone, the harmonics-to-noise, the fundamental and the loudness identical to the decimal.
- **Lab, round four** (`voice-layers-v4`): round three's voice against it with no tick in each pulse; free play has every part. `only=`
  `tone` (`&range=low|mid|high`), `wobble`, `clicks` (`&vowels=1`) measure. *Not heard.*

**Round four heard (17 Dec, `voice-layers-v4.json`):** no tick in each pulse chosen once in 4 (Motown; Soul ballad and Country without,
Britpop no difference): the clicks measured gone, but not heard as better; left off. The author: "Low voice still not working at all on
Britpop. Much better on the Country test. However, still room for improvement." Notes: Britpop "lots of vibraphone sense and trumpet hum…
still lots of hum and not real human sound"; Country "A and B are more human like. Still have some 'pure' bits that are a bit violin like."

- **Why Britpop and not Country:** the two songs' tunes sit at the same pitches (median 185 and 196 Hz); Britpop sings more "eh" (30%,
  Country "ah" 31%), but by vowel the tone is as close to the singers for eh as the rest (4.9 dB). The difference is Britpop's grit
  (0.25 in its recipe; Grunge 0.5): above 0.1 the whole voice goes through a saturator on every note. Measured, the low singer's error
  against the men 4.5 dB clean, 8.4 at Britpop's grit, 8.9 at Grunge's, 8-24 dB too much above 1.2 kHz: a brass top no singer has.
- **Built** (`voiceTone.clean`, off): the band's grit kept off the voice; the singer's own rasp on pushed notes (`voiceGrit`) stays.
- **Lab, round five** (`voice-layers-v5`): two pairs, Britpop and Grunge, the low singer, round three's voice with the grit and without.
  Grunge added to free play. *Not heard.*

**Round five heard (17 Dec, `voice-layers-v5.json`):** Britpop, the grit kept off the voice chosen: "A [with the grit]. Still very
megaphone/horny. B is much better but still too much horny." Grunge: no difference, "Don't like either." The author: "Still not there."
After five rounds the measured tone is within about 5 dB of VocalSet's singers (from 17-21 dB), and the ear still hears a horn.

## 22. A new voice, from what the rounds and real singers showed (17 Dec)

The author, after round five: "I think what I want to do is build a new voice sound. I feel like we've got stuck with the voices we
have a bit and we haven't found a way out. We can keep them as old versions, but I'd like to see if we can move to a new version based on
what we've learnt now." And before it: "look at non-classical singing voices. Classical tends to want to sound like an instrument.
Non-classical holds more of a natural voice… compare them to the VocalSet classical voices to understand the gap."

**Real singers, untrained.** Found (licences checked): [vocadito](https://zenodo.org/records/5578807) (CC BY 4.0; 40 short a cappella
excerpts by 29 untrained volunteers, folk, children's and their own songs, 7 languages), downloaded to `private/training/vocadito/`
(measured, never played). ccMixter's a cappellas: 44 by men, CC BY or CC0, listed in `private/training/ccmixter/CANDIDATES.md`; its
server refuses automated downloads (403) and its robots.txt excludes the search, so none fetched (by hand, if wanted). GTSinger,
M4Singer, OpenSinger, SingStyle111, MUSDB18, MedleyDB: non-commercial or by agreement only. Nothing found for African singing under an
open licence that is the voice alone (ILAM's archive is CC BY-NC-SA; Google's WAXAL is speech).

**The gap** (`tools/compare-voices.py`: the same measures on every recording, voiced frames, medians; our voice sung dry, its notes caught
from the song and played again with no room, since the stems carry the mix's reverb; Vocadito split by average pitch, its low group
probably mostly men, not checked by ear):

| Low voices | VocalSet men | Vocadito, low | Old voice | Sung voice (new) |
|---|---|---|---|---|
| Resonance widths F1/F2/F3, Hz | 94/125/174 | 111/149/220 | 268/422/456 | 110/146/253 |
| Peaks and dips along the harmonics, dB | 6.3 | 5.1 | 3.7 | 3.8 |
| Fundamental's share, dB | -10.5 | -3.9 | -4.4 | -7.2 |
| Ring at 2-4 kHz, dB | -14.3 | -25.9 | -19.5 | -31.4 |
| Harmonics over noise, dB | 37.6 | 19.4 | 39.0 | 27.6 |
| The second resonance's movement, Hz/s | 607 | 1428 | 212 | 878 |

Both groups of real singers, and both sexes, get brighter as they get louder (+16 to +23 Hz of centroid a dB); the old voice did the
opposite. The classical ring at 2-4 kHz is a trained singer's: untrained ones have 12 dB less (the `presence` layer had added it).
Corrected openly: I had guessed the horn came from resonances too narrow; measured, the old voice's were 2-3 times too broad.

**Built** (`voiceSource.next`, `?voice=next`; off, the old voice the default): `src/sound/worklets/sung.worklet.ts` and
`src/sound/instruments/sung.ts`, a formant synthesiser's way (Klatt's cascade) in an audio worklet, one node a note:
- the folds' pulses one cycle at a time (KLGLOTT88's flow, its derivative, the closure band-limited), each cycle a little unlike the last
  (jitter 0.5%, shimmer 4%, seeded: the same render every time);
- how hard a note is sung (`effort`) sets how long the folds stay open and how sharply they close: soft is rounder (more fundamental),
  hard brighter and louder (levelled at one effort, so the effort's own loudness stays in). It follows the note: softer as it starts,
  easing as the level settles, harder as a held note swells and as the tune goes up (0.15 an octave above the singer's easy middle),
  slackening as the note is let go (the top first, the breath coming through);
- six narrow resonances (widths 100-400 Hz) from speech's vowels (Peterson and Barney's, Hillenbrand's), scaled by the singer's size,
  and the nose's branch (m, n, the hum, and a touch of it as a long note is let go: the author's "hum… from the head as it is released");
- the breath pulsed by each opening, through the same resonances, levelled on its own way in (narrow resonances made it roar);
- the mouth glides from one vowel to the next where no consonant comes between, and the first three resonances drift a little, slowly
  (the author's "variation");
- vowels at their own loudness (an "oo" 4 dB under an "ah"), not all levelled alike.
Consonants, words, the singer's moves, the backing singers' parts: as before. The backing singers sing it too where they breathe (not
Lite's). Level against the old voice: songs within 1 dB (-1.0 to +0.8, the voice alone); held notes from -6.9 to +3.7 LU, by design (an
"oo" quieter, high notes louder); in Britpop's whole mix the voice 0.9 dB further over the band before the rider.

**Its cost:** a whole Britpop rendered offline in 81 s against 50 s with the old voice. Not the worklet's arithmetic (unchanged when
its per-sample lookups were cut); most likely one worklet node made for every note, lead and backing singers, about a thousand a song.
One continuous node a singer, as the learned instruments have, would cut it: to do if the voice is kept. Phones (which render ahead)
not measured.

**Not yet like a real singer** (measured): brightening as it's sung harder is 8.6 Hz/dB on a held low note (2.5 high; real 16-23), and
across a song's frames between -1 and +8 by two methods; the ring at 2-4 kHz 5 dB under untrained singers; peaks and dips still shallower
(3.8 against 5.1). Whether any of this is heard as a voice is the ear's.

**Lab, round six** (`/lab/voice-layers.html`, `voice-layers-v6`): four blind pairs, the old voice against the new, Britpop and Country
(low), Soul ballad and Motown (high), both kept clean of the band's grit; the new voice in free play as "the sung voice made anew". The
lab's `?measure=1&only=levels` (level by vowel and pitch, and the brightening) and `&only=export` (our voices as WAV, dry, for
`compare-voices.py`). *Not heard.*

**Round six heard (18 Dec), and the default.** The author: "The new voice is better, so I think we should implement that as the default
so i can get used to listening to it. I still get the 'singing into a bottle' sound with the Britpop - almost like too much reverb
instead of letting the voice flow away into the air." The sung voice is the default (`voiceSource.next`), and with it the band's grit
kept off the voice (`voiceTone.clean`; round six was heard with it); `?voice=old` for both as they were. Lite's backing singers, and
wherever the worklet can't load, still sing the old voice. The cost above (81 s against 50 s a Britpop offline) comes with it: phones not yet measured.

**The bottle (round seven).** Both singers were sent, beside the long reverb (1.8 s, send 0.35 lead, 0.4 backing), to a short room
(0.45 s, its first reflections 4 ms behind; send 0.2 lead, 0.15 backing) whose return goes into the drums' bus: squeezed by the drums'
compressor, and in the styles with grit (Britpop 0.25, Grunge 0.5) through the drums' crunch. A very short, bright echo is how a small
hard space (a bottle, a pipe) colours a sound. Measured, the voice alone in a verse: the room is -11.0 dB of what is heard in Britpop,
-12.8 dB in Country (which has no grit and opens a little into the hall: its space 0.6); its loudness the same with it or without.
`voiceTone.open` keeps the singers out of the room, the long reverb as it was; off by default (`?room=off` in the app). Round seven of
`/lab/voice-layers.html` (`voice-layers-v7`): the voice as the app has it against it kept out of the room, Britpop, Grunge, Country
(low) and Motown (high). The lab's layers now go back to the app's defaults after each render, and free play starts from them.

**Rounds six and seven heard (18 Dec; `docs/feasibility/listening/voice-layers-v6.json`, `-v7.json`).** Round six, the new voice
against the old: the new chosen 3 of 4. Britpop: the old "still quite trumpety but has some humaness underneath", the new "I can hear
the mouth sounds, but still has some trumpet in there"; Country: the old "still singing into a bottle", the new "very good"; Motown: the
new "sounds good", the old "a bit too much instrument". Soul ballad (the high singer) the one the other way: the new "quite flute-y",
the old chosen. Round seven, out of the short room against in it: out chosen 3 of 4. Britpop (the room "has lost the trumpet but still
has a little bit of buzzsaw under it"), Grunge (the room "really trumpet-y/horn-like"; out of it "still a bit of trumpet but probably OK
to work with"), Motown (the room "a bit more of the singing into glass feel"); Country the other way ("Both are good. B [the room] is
better when the notes get higher"). The singers out of the room is the default since (`voiceTone.open`; `?room=on` for it). The author:
"I think we're probably settled on new voices." With them the default, every style renders at -14 LUFS (`check:sketch`, in four batches: the
whole check ran out of its 35 minutes with the new voice's cost and other checks beside it). Grunge alone fell short: its tune 13.1 dB
under the band before the rider (the old voice, the grit through it, 5.4), ridden only to -7.2; its lead 4 dB up in its recipe
(`levels.hook`): -9.1 unridden, -3.9 ridden.

**What is left, by these words:** a trace of trumpet in the low singer (Britpop, Grunge: "a little bit of buzzsaw"); the high singer
flute-like in the slow Soul ballad; the render's cost (one node a note).

**Where the tune sits (18 Dec, measured).** The voice was heard as right in the middle of each singer's range and wrong at its ends.
The songs' tunes, as sung (a pitch track of the dry exports): Britpop's low singer a median of B2 (124 Hz; his verse low by the persona),
Grunge's C3, Country's B3 ("very good"); Motown's high singer D4 ("sounds good"), Soul ballad's C5, up to C6 ("quite flute-y"). And at
the ends the voice was much cleaner than real singers: harmonics over noise 28 dB in Britpop and Grunge, 38 in Soul ballad; vocadito's
men singing as low as Britpop's tune 14-21 (17.5 at B2, rising 0.63 dB a semitone), its women 26.5. Real voices at their ends are
breathier and rougher; ours was as clean as in the middle.

**Round eight** (`voice-layers-v8`; the base the voice as the app has it), three switches, all off but the third (as it was):
- `voiceTone.air`, more air at the ends of the range: the breath up to 6 times and each cycle up to 2.5 times less even (jitter, shimmer:
  a new `rough` on the worklet), by how far the note is towards the singer's edge (`AIR_EDGE`: the low singer all the way to E3, easing
  to none by A#4; the high singer from E4, all the way by C5). Fitted from held notes across the range (`?measure=1&only=air`, measured
  by compare-voices.py; all the way: 7.5 dB less harmonics over noise low, 11 high) to the gap in the songs. On the songs, dry: Britpop
  28.1 -> 17.2 dB (men there 17.5), Grunge 28.3 -> 17.2, Soul ballad 37.9 -> 29.3 (women 26.5), Country 30.2 -> 22.1 (men's line carried
  on there about 25), Motown 26.0 -> 24.4; the low singer's tilt and 2-4 kHz a little brighter with it (Britpop -16.6 -> -13.9 dB an
  octave; men -10.4). Pairs: Britpop, Soul ballad, Grunge, and Country (heard as good: does it spoil the middle?).
- `voiceTone.home`, the singer's octave set by where the tune sits (`atHomeOctave`): the tune's median within six semitones of the
  singer's middle (G3 low, E4 high), by whole octaves; not for the pair. Soul ballad's high singer comes down an octave (to about C4),
  Britpop's and Grunge's low singer go up one (to about B3, Country's height); Country and Motown don't move. Pairs: Soul ballad, Britpop.
- `voiceSource.backing`, the backing singers and the choir on the new voice (on: as the app has it since the new voice became the
  default) or on the old one: Motown, Britpop, starting on the voices alone in the last chorus.
The lab's check now also has each layer change its own pairs. *Not heard.*

**Its cost, looked into (18 Dec).** The whole-style check (`check:sketch`) ran out of its 35 minutes with the new voice the default
(beside other checks); run in four batches instead. Measured (`?measure=1&only=cost`, `&only=bench`; Firefox, this computer, other work
running): a whole Britpop 67-70 s with the new voice against 49-50 s with the old; 40 notes of 2 s, 0.8 s against 0.5. The worklet by itself,
no automation at all, about 5.6 ms of the computer's time a second of note: Firefox's own cost of running a worklet, not the voice's
arithmetic. Tried, each giving exactly the same sound (checked sample for sample on the dry exports) and no faster: the coefficients worked
out only when they change, the pitch's ratio cached, the hot loop on local copies of its state; and the resonances and effort read once a
block. Firefox can't pause an offline render (`OfflineAudioContext.suspend`), so notes can't be handed over as it goes; a note's worklet
waits silent from the start of the render (cheap: about 0.4 ms a second). The tail after a note (half a second) is needed: at the
softest release the voice is still only 26 dB down. **Left open:** one worklet a singer, reused note after note (the cost then by singers,
not notes), which means shaping every note on one node; not done unattended. In the app, notes are made a quarter of a second ahead and
phones render four-second chunks, so neither waits long; the offline renders (the checks, the lab, a download) pay most.

**Its cost, cut (18 Dec, late; the author: "Can you do the one worklet per singer to cut the cost").** First measured again: with the
worklet's sound-making taken out altogether (every sample silent), a Britpop still took 66 s against 68: the cost was never the voice's
work but how many of its nodes there were and how long each existed. A whole piece rendered offline makes every note's node at the start,
and each is called by Firefox for every block until its note (about 300 in a Britpop; the bench's 40 waiting notes made that look cheap,
wrongly: corrected here). So each singer now has a few nodes (slots), each taken for a note and free again once everything the note does
has ended (its half-second tail, its bends and vibrato: 0.8 s after it); a note turns its node on (`on`) and starts it afresh, its state
cleared and seeded as a new node's (`seedHi`, `seedLo`), so it sounds as before. The note's level, swell and rise and fall are on the
slot's way out; a singer's own rasp on pushed notes has slots of its own, one curve (the strongest drive) set to each note's drive by the
gains either side of it (tanh(x d)/tanh(d) the same shape; the old curve's clip at its very top the only difference). A slot unused for 20
s is let go; its worklet ends itself after 30 s with nothing to sing (`IDLE_LIFE`), so nothing runs on after a piece.
Measured (Firefox, this computer, two checks beside it): Britpop 68.1 s → 48.9 (the old voice 49.8-53.2), Soul ballad 48.1 → 32.0 (old
30.0), Grunge 31.1 (old 34.7); a song's nodes 28-38 rather than about 300. The same sound: every note on its own node against the slots,
the dry lead of five songs (Britpop, Grunge, Country, Motown, Soul ballad) the same to -124 dB (rounding) with the rasped notes on their
own, and the rasp at -40 dB at worst (its top); the lab's check renders single notes both ways (plain, overlapping and reused, held with
vibrato, swell and scoop: -135 dB or less; rasped: -67). Against the code before, a note's node now starts a sample earlier (the old start
was rounded up by a hair), which draws its random unevenness in another order: the same voice, a different throw, not the same samples.
*Not heard* (nothing in it should be).

**Round eight heard (18 Dec, night; `docs/feasibility/listening/voice-layers-v8.json`).** In the author's words, the layer's side named:
- More air at the ends (`voiceTone.air`): Britpop not ("A [without]. Ending sounds good, still trumpeting. B has fuzz/rattle in the
  background"); Soul ballad chosen, reluctantly ("A has a sharp discordant notes in the background. B gets a squeak too. A has a lot of air.
  Don't really like either"); Grunge chosen ("A is still singing in a bottle. B has too much rasp (sounds like a sore throat) and hiss and
  rasp in it - just too much, but clean that up and it might work"); Country chosen ("A is fine - but loses shape when note goes high
  (becomes instrumental)… A is more like a person though"). 3 of 4, each with a fault: the rattle, rasp and squeaks are likely its rougher
  cycles (`EDGE_ROUGH`) more than its breath. Left off; a gentler one (more breath, the cycles no rougher) for a next round.
- The singer's octave by the tune (`voiceTone.home`): Soul ballad brought down chosen ("A is flutely - also has squeaks. B works
  better"); Britpop raised not ("I'd go for B, for the lower voice, but still not fully there"). On since, down only: a tune sitting high
  for the singer comes down an octave; one sitting low stays.
- The backing singers on the new voice (`voiceSource.backing`, on already): Motown chosen ("A is more like a person, but both fairly
  OK"); Britpop the same.
- And across the round: "On a lot of these there is a big 'boop' sound right at the start of the phrase and that immediately hears as
  trumpet or trombone. As it plays out it gets better, but the first hit is like a trumpet burp." The next lead: a phrase's first moment.
  A first measure of the dry leads (the first 60 ms of a phrase against its body) was inconclusive (2-12 phrase starts a song, the
  consonants swinging it; Grunge's first 20-80 ms 4 dB above the body, the others not); to be measured on notes made for it.

**The phrase's start, measured (19 Dec).** `tools/onsets.py`: each phrase start (voiced after 0.3 s unvoiced), its first 300 ms against
its body (200-400 ms in), frame by frame; Vocadito's 109 phrase starts (its own pitch annotations; measured only) against our dry leads of
five songs and against phrases made for it (four like notes after a silence, `?measure=1&only=onset`). Real singers: on at once (-2 dB at
0 ms, +1 at 20), a shade brighter (+40 Hz), and **a semitone under the note, gliding up into it** (-111 cents at the start, -54 at 60 ms,
-27 at 120, -5 at 200). Ours: 40-55 ms to come up (-20 dB at 0, -9 at 20), on the note within 40 ms, and the low voice starting darker
(-366 Hz) and opening: the brass player's "bwah", likely the "boop". (The songs' first notes sit 6 dB over what follows in the old voice
as in the new: the music's, not the voice's; at equal velocity a phrase's notes are level.) `voiceTone.onset`: a phrase's first note (after
a rest of 0.3 s, not slid or scooped into) starts 70 cents further under and rises with an 85 ms time constant, comes up in 12 ms, at its
full effort. Measured with it: a vowel-led phrase -5/0 dB at 0/20 ms; the low singer's songs -58 cents at 40 ms, -28 at 80, -5 at 160
(real -69, -39, -19). Phrases led by a consonant keep the consonant's own way in (most in songs).
**More air, gentler** (`voiceTone.breathy`): round eight's breath at the ends at 0.6 of it, the folds' cycles no rougher.
**Round nine** (`voice-layers-v9`; the base as the app has it, the octave down only included): the phrase's start (Britpop, Grunge,
Country, Motown) and the gentler air (Britpop, Soul ballad, Grunge, Country).

**Round nine heard** (19 Dec; `docs/feasibility/listening/voice-layers-v9.json`). The author: "what comes out strongly is that the voice
should not have the rasp. The instruments can have it, but I think the voice itself needs to be cleaner and more natural over the top (the
constrast will be better). I couldn't quite pick up the difference between latin and English sounding to be honest."
- The phrase's start: chosen 3 of 4 (Grunge, Country, Motown; Britpop the plain). Country: "A is very good". The default now.
- The gentler air: 1 of 4 (Country): "OK - bit instrumental… a bit more instrumental" (Soul ballad); "sounds like in a bottle with a
  clipped top" (Grunge). Left off.
- English words: 1 for, 2 against, 1 the same; "couldn't quite pick up the difference". Left off (`?words=english`).
- The rasp, in its notes throughout: "too much rasp… it's like the rasp itself needs a decay or wobble on it so it's not so even
  d-d-d-d-d-d" (Grunge); "since country was better, we really turn off the rasp of voices or make it really minimal" (Britpop); "Really
  would take the rasp back a long way" (Grunge). The rasp off the voice in every style (the instruments keep their grit).
- Britpop still "singing in a bottle" in every pair: to be heard again without the rasp.
- Country: "Country vocal lead though isn't very 'country music' ish - country is more Rawhide or Stand by your man story telling": a
  note on the style's tune, open.

## 23. Words in English, and the consonants (19 Dec)

The author: "I also want to get to consonants, English word and rhythm and rhyme. Keep going to the end on this overnight."

**English words** (`src/compose/english.ts`; `lyricTone.english`, off until heard; `?words=english` in the app and the sketch lab; round
nine's third layer). About 130 common words, each written as the voice says it (syllables, onset, vowel, coda; its stressed syllable;
subject, verb, noun, adjective, determiner, preposition, an ending such as "tonight" or "away", a cry). Lines from a few simple patterns
("I need your light", "in the night", "call my name", "we run tonight"; two joined for a long phrase, one word for a phrase of a note or
two); of 160 drawn, those with a syllable a note, the one whose stresses best fit the strong beats (the Latin's measure); paired lines end
on a word of the same rhyme family (night, light, tonight, inside; day, way, away, stay; moon, soon, tune; heart, apart, start...). The
chorus sings the same words each time, each verse its own, as the Latin did. Everyday words put together by chance: no song's words; the
meaning beside the point ("you turn my wild ocean / for the dark rain", "you ride the wild moon / I keep my last tune"). Words with
clusters the voice can't yet say (br, tr, bl, fr) are left out; an "s" before a consonant is (st, sl, sk, sw).
- English's vowels for the sung voice (`Inflection.shade`): ih, ae, uh, er, aw, uu (Hillenbrand's women, scaled by the singer as the six
  are), "er" and the English "r" with the third resonance drawn down as far as the resonances' spacing allows; every other instrument,
  and the old voice, sings the nearest of the six.
- Its moving vowels and a closing "l" (`Inflection.glide`): "ay", "eye", "ow", "oy", and the r-coloured "ar", "or", "air", "eer", "ire":
  the mouth moving to the second over the note's second half (a time constant of 40 ms).
- Two consonants: "y" (from an "ee") and English's "r" (`rr`, the tongue drawn back), both glides voiced through; Latin keeps its tapped
  "r". A "th" is sung as a "d" (as singers do).
Measured: a syllable a note for phrases of 1-14 notes; paired lines end alike in more than 30 of 40; under a tenth of syllables padded
with "oh" (tests/unit/english.test.ts). *Not heard.*

**Consonants made in the mouth: tried, taken out.** A stop's burst (t, k, p, d, b, g) sent through the sung voice's own resonances, at
the consonant's place, rather than beside the voice. Measured (each burst alone: the note with it less the note without): through the
mouth 27-91 dB quieter, by consonant (a closing t, k, p 62-91 dB; a voiced b, d, g 45-66): no one gain can level it. The cause: what goes
into the mouth comes out under the note's own rise and fall, which is nearly shut during a stop's closure and after a closing stop,
just when the burst comes. To do it properly, the worklet would give the mouth's air an output of its own (with its own envelope,
open at the burst), beside the voice's; the next step for the consonants, with the closures (the voice bar of b, d, g) shaped there too.

**Consonants made in the mouth, again (19 Dec, night): behind a switch, `voiceTone.mouth`, off until heard (`?mouth=on`; round ten).**
The worklet gives the mouth's air an output of its own (`processorOptions.mouth`): what comes into the node (a stop's burst, an "s" into
a stop, a closing stop, the breath after a burst) goes through the mouth's resonances as they are set, with their own state, whatever the
note's level, and out past its rise and fall. Measured, each burst alone (the note with it less the note with it silenced), into the
mouth against beside the voice, the low singer on A3:
- In a row through the six resonances: 3.5-41 dB under (the voiced stops and closing stops the worst): a burst's narrow band falls in
  the deep dips between them, the very dips that make the vowels.
- Side by side, as a formant synthesiser's frication (Klatt's parallel branch: the second resonance up, each brought to about one at
  its peak, 0.3 straight through): 4-23 dB under, in two groups. The t, k, p and s, which come before the note, were met by the mouth's
  level before it was set (at 1, not the note's); set 0.15 s ahead: every one 20.2-23.0 dB under.
- Levelled by one gain (`mouthBurst.into` 11.9, +21.5 dB): every burst -1.5 to +1.4 dB against beside the voice (t -1.3, k -1.5, p +0.2,
  d +0.6, b 0.0, g +1.4, s -0.1, st +0.2, closing t -0.4, k +0.8, p +1.2, s -1.1). The lab's check holds them within 4 dB, 1 on the whole.
What changes is the burst's colour (the mouth's shape where the tongue and lips are), not its level. With the switch off the worklet is as
it was. The high singer not measured.

**Round ten heard (19 Dec):** chosen 2 of 4 (Britpop, Country), against in 2 (Voices and hands, Motown). The author: Voices and hands,
with it "the reverb gives it quite an echo-y sound. Bit of top hiss and boop at the bottom. B [without] is cleaner and more spoken";
Motown, without "sounds a bit better - less reverb"; Country, without "a little bit garbled"; Britpop, both "boom-y… Too much bottle".
Left off. Heard as more echo where it lost: most likely the breath after a burst, no longer shut off with the note (it comes out whole
on the mouth's way); a next try would keep that breath on the note's way and send only the bursts into the mouth.

## 24. Metal's guitars (19 Dec)

The author: "Metal - still don't like the sound of the lead guitar and the rhythm has too much grunge. Lead guitar doesn't quite have
hammer on/offs - either a slide or clearer hammer-ons. Should be played down the neck… Lead is too much accoustic - full metal guitars have
a metal 'scream' to them - very vocal with a lot of musical energy - almost like a guitar violin mix."

What it was: the rhythm on the drive amp at Metal's grit (0.7), about four times the drive of Grunge's crunch, its mids pushed before the
amp: woolly. The lead a plucked string dying away under the drive, no sustain; a hammer-on only on a slur the composer marked (a whole step
at most), three quarters as loud and duller; no slides.

What it is now (`metalTone` in `guitar.ts`; `?metal=old` for all three):
- `rhythm`: the amp `metal`: the lows cut at 170 Hz before the drive, the drive 24 grown by the grit only (1 + grit, not 1 + 3·grit + 6·grit),
  after it the mids scooped (-6 dB at 550 Hz) and a presence peak (+3 dB at 2.8 kHz), the cab opened to 6.2 kHz. Measured on the guitar lab's
  chugs at grit 0.7: low mids (200-800 Hz) 43% → 39%, bite (2-5 kHz) 6% → 9%, crest 2.0 → 3.8 (less squashed: the chug's attack), 1.1 dB
  quieter.
- `scream`: on a note of 0.3 s or more, the string's own sound held on (a few of its cycles looped from 0.2 s in, in step with the string,
  bent and shaken with it), coming up as the pluck fades and blooming over a long note, as feedback does at volume and as a bow keeps a
  violin's string going; a resonance after the amp (+5 dB at 1.2 kHz) where a cocked wah sits. A held note's level a second in against its
  start: -6.4 → -0.2 dB. The lead trimmed 2 dB to stay level with the soft pluck (+0.4 LU).
- `legato`: a quick run's steps (up to three semitones, notes under 0.3 s) hammered on and pulled off: not picked, at 0.95 of a picked
  note's level and nearly as bright (at high gain they are), coming in over 2.5 ms; a long note after a leap of a minor third to a fifth slid
  into along the string, two in three. Measured: the run's later notes against its first, picked +0.6 dB, hammered +0.8.
- `taut` (the author, asked what "down the neck" meant: "By down the string I meant one string played closer to the bridge which is the
  common more taught sound that many metal guitarists use"): the lead picked close to the bridge (a tenth to a fourteenth of the string,
  not a fifth to an eighth) and heard by the bridge pickup. Measured on a held note's first quarter second, after the amp: over 2 kHz
  30% → 32%, under 400 Hz 16% → 14%, 0.7 LU louder (the lead 1.3 LU over the soft pluck, within the 1.5 allowed). Small after the drive,
  which evens the top. Not modelled: a thicker string fretted high (its stiffness and its shorter-lived top), which the string model has no
  way to choose. *Not heard.*
