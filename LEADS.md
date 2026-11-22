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
| University of Iowa MIS | Free for creative and commercial work; reportedly not to be redistributed as-is | Analysis only: learn models from them, don't ship the recordings |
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
   and endings (n, s), the closure before a stop, Latin stress on the beats, la-la/doo-bee/ooh mixed in.
2. The bench, and a diagnosis of each current lead on it.
3. The expression layer on the existing sampled leads (legato joins, scoops, bends, breath).
4. Idiomatic writing: an ornament pass by instrument.
5. DDSP-lite: the analysis tool and the worklet; sax, flute, clarinet, violin, trumpet first; a DDSP trial alongside.
6. The voice learned from VocalSet on the same engine.
7. The electric guitar properly (string model, amp and cabinet, bends, feedback), then the Queen lessons.
8. Rebalance the hook lists by the survey (mallets to counter-melody and ear candy).
9. The rhythm section's organic variation (the author, 22 Nov: a rhythm guitarist "changing sounding or volume,
   doubling the rhythm occasionally or adding a more percussive element, or adding fills or runs").
