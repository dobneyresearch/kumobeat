# Kumobeat: working notes for Claude

Kumobeat composes music live in the browser and lets a listener steer it. TypeScript and Web Audio, no runtime dependencies. Every
note is composed by code in `src/compose/` (no model writes the music) and played by code in `src/sound/`: synthesis, recorded instruments,
and a few instruments whose tone is a small model learned from recordings (`public/models/`).

**What it is for.** The listener never writes music. They steer by mood and by journey: a road with scenery (the castle, the lake, the
quarry), a colour map from dark to bright and calm to intense, styles as turnings, dials, "love it" and "change it", stars and thumbs. The
composer turns that into notes, and the app learns what the listener likes. A new control should be something a non-musician can feel and
name ("brighter", "less busy", "stay here"), not a note, a chord symbol or a scale. Driving the notes directly (the step grid, takes and
locks) is there under Advanced for those who want it, as a way in rather than the point.

This file has two halves. **House rules** keep the thing working, legal and honest: keep them in any branch. **Taste** is what one
listener likes: on your own branch, replace it with yours. (Draft, November 2026.)

## Start here

1. `STATUS.md`: where things are, what works, what is unheard. Read it first.
2. `DIRECTIONS.md`: the ideas, in the author's words, and where each stands. `DECISIONS.md`: what was settled and why.
3. `ARCHITECTURE.md` for structure, `BUILD_STEPS.md` for the plan, `LEADS.md` for everything about the lead sound.

The documents describe the author's journey. A branch should begin a "Journey" section of its own at the top of DIRECTIONS.md, in its
own listener's words, and not rewrite what is there.

## How to work with the person

- **They are the ear; you are not.** You can't hear it. Measure what you can (loudness, levels between parts, where notes fall, how often
  things repeat), say what you measured, and mark everything else *not heard*. Never report a sound as better; report it as changed.
- A musician may say "the bass should push into the chorus"; a listener may say "it plods". Both are enough. Turn it into something
  measurable, show the number before and after, and make the change small enough to judge.
- Give them two versions to choose between, the same piece, levelled, rather than asking them to describe a sound. Vary which comes first.
- Say when a figure came from one piece, or from a different method than the one it is compared with. Correct yourself openly.
- Don't put new controls on the road or the dashboard without showing them first.
- Record their words when an idea opens or shifts: DIRECTIONS (the idea), DECISIONS (the choice and why), STATUS (the state).

## House rules

**Sounds and people**
- Only sounds that are synthesised here or free to use; each recording's licence is in `public/sounds/CREDITS.md` and
  `public/credits.html`. Ask before downloading any. New sounds arrive with their licence text and a credit.
- Styles are in the spirit of a genre or an artist, never a copy of a song, a recording or a voice. Don't recreate an existing work.
- `private/` is git-ignored: a person's own recordings and reference material. Never commit, send or ship anything from it.
- Nothing about the listener leaves their browser. "Copy settings" shows the text and leaves the sending to them.

**Music code**
- Everything is decided from a seed, so a piece can be composed again exactly. Use `makeRng(seed, 'what it is for')`; never
  `Math.random` in `src/compose/` or `src/families/`.
- A saved piece keeps its notes (`frozen.ts`). A change to the composer may change new pieces, never saved ones.
- An intro may have no bars (a piece that starts straight in): code that walks the sections should allow it.
- Ticks, not seconds, in composition: 960 to the quarter, 3840 to a bar of four-four, 240 to a 16th.
- Variation must be *structured*: by the noise map, the phrase and the section, not a fresh roll per note.

**Testing**
- `npm test` and `npm run typecheck` before any commit; read the results before saying they passed. `npm test -- -u` only after looking at
  why a snapshot changed, and say so.
- The browser checks run real headless Firefox (`tests/browser/run-page.sh`; written for Linux with Firefox as a snap, with a profile
  under `~/snap/firefox/common`: elsewhere that path needs changing). Develop and check in Firefox first.
- On a phone: `npm run phone` serves the build over https to the home network (a certificate for the computer in `private/cert/`; Firefox
  gives audio worklets and sensors only to secure pages). `?perf` and `?measure` send their reports back into `private/perf/`. Phones and
  tablets render the music ahead (`src/engine/ahead.ts`); `?ahead=1` turns that on on a computer, `check:ahead` tests it.
- Don't edit source or `index.html` while a browser check runs: the dev server reloads the page and the check fails. For a long one,
  use a detached `git worktree` with `node_modules` linked.
- Checks can run side by side on other ports (`APP_PORT=5193 REPORT_PORT=8793 …`), pinned to some cores by `PIN=0-5`. Not beside the soak.
- After a change to the sound, `npm run check:sketch` (every style to −14 LUFS; `lab/sketch.html?auto=1&families=a,b` for some).
- Stop processes by number, in a separate command; `pkill -f` matches its own shell. Never stop a browser that isn't a test one.

## Where the music is

| To change… | Look in |
|---|---|
| A style: tempo, chords, form, feel, instruments | `src/families/*.ts` (a recipe, about 50 lines; `types.ts` explains every field) |
| A style change with a way back (one URL flag each, `?styles=before` for all) | `src/families/trials.ts` |
| The rhythms a style's tune is drawn from | `src/compose/feels.ts` |
| The verse's own tune (`planVerse`), its other mode (`plan.ts`), back under the last chorus (`reprise` in `arrange.ts`) | `src/compose/players.ts` and those |
| The hook written first and chords found for it, in some pieces | `src/compose/hookfirst.ts` |
| The tune, bass, chords, drums, how a phrase comes in | `src/compose/players.ts`, `grooves.ts`; `triple.ts` for three-four and six-eight |
| The plan of a piece; sections as a story; silence | `src/compose/plan.ts`, `forms.ts`, `story.ts`, `silence.ts` |
| Chords on repeats; backing, answers, counter-melodies; the choir | `src/compose/harmony.ts`, `arrange.ts`, `choir.ts` |
| Which of several candidates is chosen | `src/compose/critic.ts` (marks faults rather than hooks, and hasn't been tested against an ear) |
| Scenery: what the castle or the lake does to the music | `src/compose/scenery.ts` |
| A picture to a look and its styles (scene matching), and a track for it | `src/app/scene.ts`, `lab/photo.html` |
| Two styles taking turns in one song (interleaving), and how one hands over | `src/compose/guest.ts`; the guest's own instruments in `src/engine/live.ts`; heard at `/lab/two-styles.html`; Style fusion (60% of Surprise me's tracks, the slider in More controls) in `src/main.ts` (`fuse`), partners by beat in `src/compose/beats.ts`; the drive's lead-out (`?leadout=1`) in `switchTo` |
| Which instruments a style's lead may be; from style to sound | `src/app/route.ts` |
| Instruments, the voice, guitars; the mix | `src/sound/instruments/`, `src/sound/session.ts` |
| The sung voice (sound) | `src/sound/instruments/voice.ts` (`Voice`, `voiceTone`), `sung.ts`, `src/sound/worklets/sung.worklet.ts` |
| The words it sings | `src/compose/words.ts` (Latin-like), `src/compose/english.ts`; onto the notes in `inflections()` in `players.ts` |
| Playing live, blends, steering | `src/engine/live.ts` |
| The app | `src/main.ts`, `index.html`, `src/ui/` |

## Voices: how the singing works (not obvious from the code)

There are no real lyrics and no recorded singers. The voice is synthesised (`src/sound/instruments/voice.ts`): a throat's buzz shaped by the
mouth's resonances into vowels, with consonants made as bursts, hisses and closures, and a singer's moves (scoops, slides, vibrato that grows
on a held note, strain at the top of the range). Those moves (`sing()`) are borrowed by every instrument that can bend a note.

What it sings is chosen by the listener (the menu under Variation):
- **Ooh, aah**: vowels alone. **La-la**: a syllable a note. **Scat**: jazz syllables (doo-bee, ba-da), most in the jazz-rooted styles.
- **Words, plain** and **Words, sung** (the default): Latin-like words (`src/compose/words.ts`), lorem ipsum and old Latin, long out of
  copyright. The meaning is beside the point (the author: "words don't matter… but they help set a pattern"). Each piece has its own chorus
  line, the same syllables on the same notes every time, so the hook is learned as a sung line is; each verse its own words on the same
  tune; paired lines rhyme by vowel in most pieces. Stress falls on strong beats by Latin's own
  rule, consonants carry over onto the next vowel ("lo-re-mip-sum"), and runs of la-la and an open "ooh" on a long last note are mixed in.
  "Sung" adds the singer's bends; "plain" leaves them out.

- **Words, in English** (19 Dec; the default since round nine, "I'd keep English words on… a fuller listen over time"; `?words=latin` for
  the Latin-like; `lyricTone.english`): common words in simple lines (`compose/english.ts`),
  chosen so their stresses fall on the strong beats, paired lines rhyming by family ("night, light, tonight"); everyday words put together
  by chance, no song's words. English's own vowels and its moving vowels ("day", "night") go to the sung voice only
  (`Inflection.shade`, `.glide`); every other instrument sings the nearest of the six (`Vowel`).

**Singers.** A low and a high lead, or the pair an octave apart (Vocal on the Lead dial, pressed again). A singer sings the tune in their
own octave, brought down an octave when it sits high, never raised (`voiceTone.home`). Backing singers answer the lead and sing oohs
under it; a choir in parts (`choir.ts`) in eleven styles; a rasp on pushed notes in some (`Palette.voiceGrit`).

**Which voice plays** (`src/sound/instruments/`):
- **The sung voice, the default since 18 Dec** (LEADS 22): pulses from the vocal folds, one cycle at a time, through six narrow resonances,
  in an audio worklet (`sung.ts`, `worklets/sung.worklet.ts`); brighter as it gets louder, gliding between vowels. Measured against
  untrained singers (Vocadito, measured only) by `tools/compare-voices.py`, and its phrase starts by `tools/onsets.py`. Each singer plays on
  a few worklet nodes reused note after note (`Voice.slots`): Firefox's cost is in how many nodes there are, not their work (one node a
  note cost 68 s for a Britpop rendered offline, the slots 49). A node is switched to a new note by its `on` parameter and starts it
  fresh; the lab check holds that reused nodes sound as one a note does.
- `?voice=old`: the voice before it (three resonances, in `voice.ts`).
  `?voice=new`: a version fitted to VocalSet (heard as worse, 16 Dec). Lead sound: Learned: a small network learned from VocalSet
  (`voice-net.ts`, LEADS 18). VocalSet and Vocadito are measured, never played.
- **Its switches** are `voiceTone` in `voice.ts`, each with a doc comment saying what it does and who heard it. On: `clean` (the
  band's grit kept off the voice), `open` (out of the short room: Britpop's "singing into a bottle"; `?room=on` puts it back), `home`.
  On since round nine: `onset` (a phrase begun as a singer begins one, a little under the note: the "trumpet burp"). Off after hearing:
  `rasp` (the singer's own rasp on pushed notes: "the voice should not have the rasp… cleaner and more natural over the top"; `?rasp=on`),
  `breathy`, `air`, `mouth` (consonants made in the mouth, on an output of the worklet's own, levelled within 1.5 dB of beside the
  voice: round ten 2 of 4, "echo-y… a bit of top hiss"; `?mouth=on`), and the older layers.

**Devices with the voice**, each by its share in a piece, never every piece: the voice first (the intro's phrase sung alone, the band after:
`compose.ts`, `VOICE_FIRST`) and a spoken first verse over the drums and bass (`story.ts`, `spokenBar`).

**A style of the voice alone: Voices and hands** (`families/voices.ts`, 19 Dec): no instruments, only the voices, stomps and claps (the
`stomp` groove in `grooves.ts`, on the recorded hand percussion). The place to hear the voice "without the distraction of other
instrumentation". A style with no bass or chords anywhere gets the shared sections without them (`templateOf` in `forms.ts`), no middle
eight, no unison and no producer's signature: keep that in mind when adding a device that brings the band in.

**Where the author listens.** `/lab/voice-layers.html`: blind pairs, round by round, the same passage levelled, the order varied; answers
saved in the browser, exported to `docs/feasibility/listening/voice-layers-v<N>.json`. A new thing to hear is a switch, then a layer in
`voice-layers.ts` (`TONES` or `LAYERS`, `NAMES`, `PAIRED_LAYERS`, and its songs in `PAIRED_BY`: an even number, half heard first), the
round's text in the html and `VERSION` raised for a new round; `?auto=1` checks every layer changes its pairs. `/lab/sketch.html` has a
"New to hear" list: pieces with a new device, and what to listen for and when; keep it up to date when a device is added.

**Unsolved.** Realism. Consonants were the big step ("wah-wah" before) but are still noise beside the voice: sent through its mouth they
came out 27-91 dB quieter, as the note's own rise and fall shuts it at the burst; now on an output of the worklet's own, side by side
through the resonances, behind `voiceTone.mouth` until heard (LEADS 23). English words lack clusters (br, tr, fr) and sing "th" as "d".

## Adding a style (tried, 25 Nov)

1. A recipe in a new file in `src/families/` (copy the nearest: country's is in `newer.ts`), registered in `src/families/index.ts`.
2. Its lead instruments in `src/app/route.ts` (by the `'country':` row): `npm test` fails until it has them.
3. Its starting balance in `src/app/balance.ts`: any sensible row to begin with, then `npm run measure:balance` (about 15 minutes).
4. `npm test` writes its snapshots; `lab/sketch.html?auto=1&families=<id>` renders it. A country on the road (`src/ui/looks.ts`) and its own tune
   rhythms (`feels.ts`) are optional. Then listen to several seeds in `/lab/sketch.html`.

## Taste (the author's: yours may differ)

- Plain is the ground, ornament the spice; ornament and producer's moves are placed by the song's structure, never at random.
- No lifting the same song up a key to keep it going (cheesy). A verse in another mode on the same home note is allowed. Clap-roll
  build-ups are cheesy when they recur.
- Natural, recorded instruments over plinky synths; simple chords over rich ones; variation about 0.7 (not "plastic cookie cutter").
- Hooks with a rhythmic game (triplets, dots, snaps, pushes, three against two) liked blind: "the off-the-beat feel"; by shares, never
  every piece.
- The lead matters most: off the beat where the style is, sung in a pop range, phrasing with the beat as a singer does.
- Whatever every piece does, a long session hears as a watermark: devices are decided per piece, sometimes yes and sometimes no, each
  by a share scaled by the Variation dial (`shareAt`): a new device takes its share through it.
- A hook that ends on a repeated note grates over a session: the catch steps into its last note.
- A story in each song; choruses that open out; answers about level with the lead where nobody sings over them.
- Tracks of about two and a half minutes. More listening than operating, and a rejection easier than a selection.
- No new styles for the moment (forty-five: Voices and hands added 19 Dec by the author's choice, "particularly the style build on voice
  and rhythm"; a Bacharach-spirited one held). The slip road and the driving controls are parked.

These are opinions, and the author, who says they aren't particularly musical, would like to hear them overturned by somebody who is.
On this repository's main branch they stand until the author says otherwise.
