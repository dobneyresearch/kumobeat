# Kumobeat: where we are

Handover note, updated 1 December 2026 (the end of the tenth session). Read this first when picking the project back up. The plan is in
[DESIGN_PLAN.md](DESIGN_PLAN.md), the structure in [ARCHITECTURE.md](ARCHITECTURE.md), the step list in
[BUILD_STEPS.md](BUILD_STEPS.md) and settled choices in [DECISIONS.md](DECISIONS.md). The thinking behind it, the
ideas and metaphors and where they are heading, is in [DIRECTIONS.md](DIRECTIONS.md). [README.md](README.md) and [CLAUDE.md](CLAUDE.md) are drafts (25-26 Nov)
for somebody taking it on their own journey with their own Claude; no licence is set (explored: see DIRECTIONS 18).

## In one paragraph

Kumobeat composes music live in forty-five styles (eight groups: Dance, Hip-hop, Mellow, Pop & global, Guitar bands,
Soul & funk, Folk, Classical), in four-four, three-four and six-eight, and lets you steer it. Press Play and it drives
through the tracks, each about two and a half minutes (house, furniture music and the crescendo longer), blending one
into the next. Surprise me is on from the start and picks from your playlist (styles and groups ticked on or off).
The screen is a drive centre: the road runs into the music, with the four elements in its left corner (a compass that
steers as the colour map does) and the Lead dial in its right (Auto, Piano, Vocal, Guitar, Random; Vocal again goes
round the low singer, the high and the pair). Under it, two rows of four dials on dark grey: rhythm, bass, lead and
drums (each with a pause, a meter, Change and a thumb down); tempo, variation (with how a voice sings: ooh aah, la-la,
scat, words plain or sung), range (pop to opera; Auto is the style's start) and love it / change it. Each track starts at
its style's own settings; what the listener turns (volumes up to +11, tempo, variation, range) is learned for that style and
the dials go back. The style lists fold either side. Each song is a story: a close first verse, choruses that open out (a
choir in parts in eleven styles), answers that come up to the lead's level where nobody sings over them, its own signature
moment, harmony that now and then surprises, and never a change of key. The tune has its style's own rhythms (tresillo,
claves, bells, triplets, pushes…) and its phrases don't all begin in the same place. Much is decided by the piece, sometimes
so and sometimes not, so a long session hears no watermark: how it begins (straight in, two, four or eight bars), a four- or eight-bar
hook, a hook written first with its chords found for it and a rhythmic game (triplets, dots, snaps, pushes, three against two), a verse
with a tune of its own, in a darker mode, coming back under the last chorus. Tracks can be given stars, kept (with
their notes) after they have gone by, saved as files and exported (mix, stems, MIDI). A newcomer's first three are electronic.
On phones and tablets the music is rendered a few seconds ahead into finished audio and played as media, the screen kept awake (it had
glitched played live); Lite, for slower devices and phones, always plays as an album. Everything for driving the music yourself is under
Advanced. It is the toy, Phase 1 of the plan, shared privately at dobneyresearch.com/kumobeat. In the lab and by link, not yet on the board
(1 Dec): a photo read as a scene (`/lab/photo.html`) and made into a track; two styles in one song (the second's groove in the verses on its
own drum kit, chosen blind at `/lab/two-styles.html`); Style fusion with Surprise me and a lead-out between tracks on the drive: since 16 Dec on
in the app, by chance (60% of the tracks Surprise me picks, the same for the lead-out), with a "Style fusion" slider in More controls.
**Style fusion on the board (16 Dec).** The author: "Add fusion and leadout to the build as a randomised feature that comes on when
choosing the next track with 60% likelihood of fusion. And add a likelihood of 'fusion' in the advanced settings as a slider so it can be
played with by advanced users." A track Surprise me picks is fused by the slider's chance (60% at first, rolled once a piece; kept in this
browser, `kumobeat.fusion`); the lead-out between tracks on the drive by the same chance. On Lite the partner's groove plays on the first
style's own instruments (no second set). `?fusion=` and `?leadout=` (1 or 0) still force them. Not by Variation: the author set the share.
*Not heard over a session.* check:photo 11, check:browser 89, check:ahead 8, check:mix 23, check:projects 36, tests 2840.
**The lead voice, produced (16 Dec).** The author: the lead voice "is still the weakest part of the sound… lacking something somewhere";
"Add the production elements - I think they are worth doing", then the phrasing ("poetry or open-source songs… learn patterns, don't
copy"), then the voice itself (DIRECTIONS 22). Built: the sung lead produced as a pop vocal (`fx/vocal.ts`: compressed, brought forward,
the esses held back, a little warmth, on a plate; at full a double in the choruses and echo throws at line ends), levelled within about 1 LU
of where it sat (LEADS 16). Off in the app until the author chooses at `/lab/vocal.html` (five sung styles, three ways, blind). *Not
heard.* check:vocal 3, check:voices 110, tests 2840.
Heard blind: light best in three of five, as sung in two, full in none; the author "reacting a bit to the style… I'm hearing the
watermark". Left off for now. **The verse phrased (16 Dec):** the line measured in every style (`npm run measure:lines`): verses square,
lines never led into, the first chorus looping. Now a verse's beat notes are sometimes sung ahead of the beat and held, and some lines led
into, by the style's habit; the chorus's lines breathe (an eighth after the call, a beat after the answer) and the answer sometimes comes
home early (`compose/lines.ts`, DIRECTIONS 22). On in the app. Heard blind (`/lab/lines.html`): phrased best in three of six (Britpop,
Euro pop, country), as written in three (Motown, pop funk, soul); "they should stay definitely"; the soul and funk styles lighter. The
verse made words first: its lines scanned from a hidden stress pattern, in pairs on one metre (DIRECTIONS 22); round two on the same page,
*not heard*. check:lines 3,
check:browser 89, check:ahead 8, tests 2847 (composition snapshots updated: the tune's lines and the parts that answer them; the beat
table moved by 0.01 in five styles).

**Open (2 Dec):** free software under the AGPL 3.0 or later with a required credit to Dobney Research and changed versions marked
(`LICENSE`, `NOTICE.md`); the build publishes the documents as pages at `/kumobeat/open/` with a link to the source on GitHub,
`github.com/dobneyresearch/kumobeat`, at the commit built (`tools/publish-open.ts`, at the end of `npm run build`; build after committing,
and push that commit before uploading the build).

## The logo

In `public/brand/` (made by `tools/make-logo.py`, see its README): the logo, icons and a share card that shows when a
link to the toy is posted.

## Starting it

```
cd ~/Claude/Music
npm run dev
```

Then open **http://localhost:5180/** in Firefox: the toy. (If the dev server was left running from before, stop it
and start it again so it picks up the latest files.)

**In the toy**, all changes land on the next bar line or phrase line and are signposted ahead on the road (or marked
on the timeline). Two tabs: **Listen** and **Advanced** (it remembers which). Hover over a button for what it does.

| Control | Where | Key | What it does |
|---|---|---|---|
| Play / Stop | Listen | Space | Starts driving through the tracks |
| Lead dial and Fix | Listen (on the road) | | Auto, Piano, Vocal, Guitar, Random; Vocal again for the other singer. Fix keeps it for the tracks after; unticked, each new track starts on Auto |
| Full screen | Listen (⛶ on the road) | F | The road fills the screen, the dashboard floating over it, pause and play by the timer; Esc or ⛶ to come back |
| The road / the timeline | Listen | V | The road: driving into the music, signposts for sections, rounds, exits and the next piece. The timeline: a block per beat |
| Styles as turnings, Surprise me ✦ | Listen (either side of the road) | | A style: its next track from the next phrase line, and the tracks stay in it. Surprise me: a setting; each next track's style picked for you from your taste, shown as Up next |
| Love it ↔ change it slider | Listen (the dashboard) | ↑ ↓ | Turn it as you listen. Low, more detours; high, it stays on course. Left alone it drifts back to rest |
| Stay here / Move on | Listen (the dashboard, above the slider) | S | Loops the section you're in, and the track won't end, until pressed again |
| Change it ⏭ | Listen (the dashboard, below the slider) | N | The next track (Up next), from the next phrase line. Also a rejection: of the style, or of a scene that arrived in the last eight bars, which then come up less often |
| The dials: rhythm, bass, lead, drums, tempo, variation, range | Listen (the dashboard) | | Turned by going round them (or the wheel, the arrow keys). They belong to the track: what is turned is learned for its style, and the next track starts at its own. Change under each part: | That part played another way from the next bar: the lead another instrument from the style's own; the rhythm another keyboard (grand, upright, electric piano) where it's on keys; the bass a double bass for a bass guitar or back; the drums the other kit; and always a new take of the pattern. Each press is a rejection: what was playing comes up less often |
| ＋ Keep | Listen | K | Adds the piece with its notes, your settings and where you were to the Kept list (rename ✎, save as a file ⤓, remove ×) |
| ⇩ Export | Listen; each kept piece | E | The piece from first bar to last: the mix at a loudness, stems, MIDI, the piece itself |
| ⏸ ▶ | By the timer on the road, full screen too | Space, in full screen | Pause, and carry on from the same bar |
| ☆ to ★★★★★, ♡ Keep | Listen (Tracks) | | Stars for the track playing and the last four; one gone by can be kept, notes and all |
| Thumb down | Listen (by Change) | | Less of that part in future; this piece plays on. Again to take it back |
| ↶ ↷ | Listen | Ctrl+Z, Ctrl+Shift+Z | Undo and redo: settings, your mix, the parts, the Kept list |
| ↻ Carry on | Listen, when stopped | | The piece that was playing when the page was closed, or Stop pressed |
| Open a piece from a file… | Listen (Kept) | | A `.kumobeat` file: kept, and played |
| ● Record | Listen | R | Records from now; when stopped, a mastered WAV and a MIDI file |
| ⟲ Keep that, 30 s / 1 / 2 min | Listen | J | Saves what you just heard (the recorder always listens), mastered, with its MIDI |
| Listen as: Drive, DJ set, Album | Listen | | Drive: each track blends into the next over eight bars. DJ set: tracks blended (a tunnel when the style changes), sometimes moving to another style you like. Album: tracks end with a turn or a fade |
| Tracks | Listen | | The last four tracks, the one playing (time, length, progress) and Up next (click to go now) |
| Dials: energy, mood, richness, earth ↔ air, variation, each time round | Advanced | | Drag, wheel or arrow keys; the same as the sliders. Energy's needle follows the piece until you turn it |
| Reactions: ♥ Love, zz Samey, ⇄ Ugh | Advanced | 1–3 (L) | A badge at that moment. Samey takes a detour; Ugh swaps the tune instrument and goes somewhere of another colour |
| Scenery | Advanced | | Motorway, Backroad, Hills, Lake, Castle, Clouds, Quarry, Forge: go there from the next phrase (the quarry only when asked for) |
| Colour map, richness, earth ↔ air, Let go | Advanced | arrows | Drag to steer (across dark to bright, up calm to intense); tap a place to go there |
| More controls | Advanced | B (build) | Energy, mood, each time round, the dial searches, chorus words, variation, hook sound, sound quality, build and drop |
| Under the lid: the steps and the noise map | Advanced | | The step grid, two bars at a time, or any section; a new take and a lock for each player. Each player's looseness and the composer's leans across the bars; paint tighter or looser, re-roll, area size |

**The lab pages**, for focused listening and checking (same server):

| Page | For |
|---|---|
| /lab/sketch.html | One whole composed piece per style and seed, rendered, with WAV and MIDI download |
| /lab/sounds.html | Every recorded sound, with pads and grooves |
| /lab/listen.html | Blind A/B listening tests |
| /lab/drop.html | The original build-and-drop experiment |
| /lab/sound.html, /lab/timing.html, /lab/composer.html | Phase 0 proofs |
| /lab/voices.html, /lab/guitar.html, /lab/elements.html | The synth voices, horns and percussion; the guitars; air and earth (each with `?auto=1` checks) |
| /lab/hook.html | Blind A/B of hook sounds, with a tally |
| /lab/critic-listen.html | Which would you keep? Twenty blind pairs: the critic's best of six against its worst |
| /lab/photo.html | A photo to a style: its palette, where it lands, three styles with why |
| /lab/road.html | The road view: every scene, a build and drop, signs, and each style's country, moving at 120 bpm |

## What exists

- **Forty-five styles, in eight groups** (the list is in `src/families/`; the history of each is in the table under
  Known gaps): Dance (Euro house, deep house, Afro house, nu-disco, UK garage, drum & bass, disco, disco funk, dance
  anthem), Hip-hop (boom-bap, trap, Dilla swing, G-funk), Mellow (lo-fi hip-hop, bossa nova, café jazz, Celtic air, swing
  crooner), Pop & global (Euro pop, amapiano, reggaeton, ska, Euro-disco pop, reggae), Guitar bands (British beat, grunge,
  anthem, metal, Britpop), Soul & funk (Motown, Wall of sound, funky soul, funk, soul ballad, pop funk), Folk (French
  chanson, classic chanson, country, Irish jig, musette waltz), Classical (furniture music, crescendo, minimal, nocturne).
- **A composer:** a planner (key, mode from mood, tempo, progression, form) and five players (drums, bass, chords,
  hook, texture), built on a theory library (modes ordered by brightness, voice-leading proven smoothest, rhythm
  grammars, galant schemata). Hit craft built in: a taste of the hook in the first second, the full hook within 40
  seconds, chord tones on every strong beat of the hook, a hook colour apart from the chords.
- **Sound:** synthesised drums and synths plus recorded instruments (grand and upright piano, a drum kit, hand
  percussion, vibraphone, kalimba, marimba, trumpet, trombone, flute, tenor sax, and from 19 Nov clarinet, violin,
  harp, glockenspiel, harmonica and ocarina), all free licences and credited in `public/sounds/CREDITS.md`. A mixer,
  offline mastering to −14 LUFS, and analysis tools (`tools/analyse-audio.py`, `tools/squash.py`).
- **The order map in sound:** every hit and note drifts in tone, length, level and (lightly) timing, smoothly per
  player.
- **Scenery** (19 Nov, `src/compose/scenery.ts`): each chapter is the motorway or a short detour that changes the sound's
  mood, the chords and sometimes the drum pattern (never the key or the tempo); how often depends on the dial, and any can be asked for.
- **The tune, played:** straight the first time, then with accents, pushed notes, grace notes, looser or tighter
  phrasing and the odd note left out; each note's tone follows its touch.
- **Evolution:** each time round a piece becomes a new chapter: maybe another progression, other section lengths and
  shape, a developed hook (same rhythm, new contour); never another key. The "Each time round" lever sets how much, and each new round says what changed.
- **Shapes:** each style's form varied by moves: a middle eight with its own chords, a breakdown to chords and hook, a
  drum break, a doubled last chorus, a shorter road. The first hook still comes within 40 seconds.
- **Harmony guards:** no accidental diminished chords, no held or on-beat avoid notes in the hook, no semitone rubs in
  voicings (ninth chords voiced rootless). A test keeps every style and mood under one rub a bar, none against the bass.
- **The live engine:** composes just in time, hands over between tempos on bar lines, morphs pieces over eight bars
  with one gliding tempo and the parts handed over in turn.
- **Proposals that get better:** each new piece is the best of six by a hit-craft critic (hook early, singable, on
  the chords, nothing jarring, comes home…) and your taste; the taste model learns from keeps, likes, recordings and
  quick skips, the reactions and the like dial, and says what it has learned under the Kept list (with Forget
  it): what you lean towards and skip, which styles make you move, and which kinds of section lift your dial.
- **A hook rider** keeps the tune a steady amount under the band whatever plays it, as a mix engineer rides a vocal.
- **Tracks, the road and the drive centre** (20 Nov): see the controls above, and the rows from "Keep that" on in the
  table under Known gaps.
- **Exports:** Record in the toy (mastered WAV and MIDI of what you heard, tempo glides included); whole pieces from
  the sketch lab (WAV, and MIDI with named tracks, section markers and the intent curves).

## The author's taste so far

From playing the toy (19 Nov): Samey was the main complaint; Love rare, Wrong and Calm unused. Dance and hip-hop
felt more varied than the mellow and pop styles. A slightly low dial felt good for background music. The hook sounds
were getting grating and lacked the beat's variation; the rhythm's constancy got boring; some styles felt rushed.
Euro pop "sounds really good… more of that sense of movement and journey". Wants to steer the colour (mood, harmony,
a little timing, the pattern itself) like a drive with changes of scenery, not just react.

Earlier: transitions and evolution over build and drop; Like and Stay here over Again! and That bit! (18 Nov). Natural,
recorded sounds over synthetic ones (grand piano won 3–0); simple and direct (block chords, simple
progressions); a catchy start ("if it's dull you give up"); visual first (the timeline made build and drop make
sense); variation at 0.7 or more ("exact sounds like plastic cookie cutter stuff"); sensitive to low-end distortion on
headphones. Listens to Stromae and European music. Prefers choosing between two to describing sound.

## Design rules learned

1. **Intent, not timing:** every press snaps to a musical boundary; a tap gives a complete result.
2. **Show the future:** anything asked for is shown at once, at the bar where it will happen.
3. **Demonstrate, then narrate:** each control is shown working before it's handed over.
4. **Build, don't cut:** changes arrive in layers on musical boundaries.

## Checks

`npm run check:all` runs everything (about 45 minutes): 2,851 unit tests (16 Dec) and the browser checks in headless
Firefox, including one that plays the toy end to end (89 checks: changes of track and style and the blend, the tabs,
the track list, Surprise me, Change it pressed twice, the mixer and its Change buttons, the tempo, the road and its
signs, the dials, the noise map, scenery, reactions, the dial, stay, record, Keep that, proposals…). `npm run
check:sketch` renders all forty-four styles to −14 LUFS (last whole run 25 Nov, `9452b54`: 44 of 44); `check:voices` (125), `check:guitar` (95), `check:guitar-listen` (35), `check:track-end` (6)
and `check:elements` (7) check the synth voices, horns and percussion, the guitars and the air and earth mix;
`check:sounds` plays every recorded set. `check:critic-listen` (6), `check:verse-listen` (5) and `check:hook-listen` (5) are the blind tests' pages; `check:mix` (21) is a style's learned balance; `check:hold` (12) is the pause; `check:ahead` (8) is rendering ahead (forced on with `?ahead=1`); `check:listener` (16) is stars, thumbs and keeping a track gone by; `check:lid` (12) is the step grid and the lanes, `check:search` (8) the dial's search, `check:photo` (9) the scene-matching page, a picture's track, Style fusion and the drive's lead-out, `check:two-styles` (3) the blind page for two styles in one song;
`check:export` (12; `?only=styles&styles=…` for more) renders and reads exports back, `tools/check-export.py` reads them with ffmpeg
and Python; `check:projects` (36) is saved pieces, undo, the export window and a newcomer's first tracks; `check:slow` (19) is the slow device and recordings that won't decode; `check:load-cost` what loading costs;
`check:thrift` Lite's recordings against whole ones. `check:session-cost` and `check:lite-cost` time the audio work;
`measure:balance` writes the dials' starting places. `npm run check:soak` plays each listening mode for ten minutes in the real
app (`?modes=album` for one; `?minutes=` to change the time): no stalls, no gap of silence, the audio clock keeping
up, tracks moving on, none past about 400 s. The browser checks can run side by side on other ports (`APP_PORT=5193
REPORT_PORT=8793 npm run check:sketch`), but anything heavy alongside the soak makes its clock lag. Don't edit source
files (or `index.html`) while a browser check runs: the dev server reloads the page and the run fails. The check
saves its progress as it goes (`progress.txt` in the folder given as the runner's fourth argument), so a stall shows
where; a run that never reports ends at the limit with "No results arrived".

## Known gaps and open questions

| Gap | Note |
|---|---|
| Not yet heard by the author | Scenery, the steering dial, Samey and Off, the six new tune instruments, the tune's new phrasing, and the slower bossa, café jazz and ska (19 Nov): checked by tests, measurements and screenshots, not by ear |
| From play, 19 Nov (night) | Bossa dissonance at scene changes, an out-of-octave note in the hills, and tempo changes within a piece: fixed (tested: no rubs either side of a scene change in any style; no new octave leaps; scenes keep the tempo) |
| Transitions (19 Nov, late) | Heard: "way way better". Since then: the theme carries through scenery (the same car), the four manoeuvres and the three listening modes: tested, not yet heard |
| Carries (19 Nov, evening) | Fills, pickups, bass lead-ins, varied comping and pushes into chord changes added to the newer styles, and richer chords for bossa nova and café jazz: not yet heard |
| From play, 19 Nov afternoon | The newer styles (especially bossa nova and ska) work less well than the originals and lack carries; the dial can't drift them towards what the author likes; the hook balance swings; transitions should slide; Off should be Ugh; scenery buttons need instant feedback; the lake was disappointing (its pad is silent in the hip-hop mix used by the mellow styles and ska) |
| Scenery on the timeline | A coloured strip and a name; no landscape picture yet. Scenes don't yet change the tune instrument (Off does) |
| Mellow and pop variety | The author heard less variation there than in dance and hip-hop; scenery applies to all styles alike, which should help. Not yet checked by ear |
| Builds by themselves | The evolution doesn't yet choose builds and drops on its own; the button still does |
| Morphs | Heard 18 Nov: "more flow but still not a seamless blend", OK for now. Doesn't bridge keys; two pieces in distant keys overlap for a few bars. A lead-out (1 Dec, `?leadout=1`): the old track takes the next one's groove for a phrase first; *not heard* |
| Two styles in one song | The way chosen blind (the guest's groove on its own kit), but the pair matters: Bossa nova + Deep house "not smooth feeling", the Wall of Sound's stop before its chorus "catches my ear". Fusion's partners by beat (where the drums fall, not swing or feel); the tune, key and form are the first style's throughout. Parked: "will still need work downstream" |
| Picture reading | Paused: by Claude's own expectations 37 of 47 looks right, with thresholds set on those photos; "the human eye is much more sensitive" |
| Demonstrations | The "Hear an example" idea from the drop lab isn't in the toy yet |
| Critic and taste: by ear | Both built and tested by simulation; whether the critic's picks are better to the ear, and whether the taste note rings true, needs listening |
| Long play test | The engine was flawless for the 8 minutes measured; the headless harness starts very late in long runs, not yet explained |
| Balance in the new styles | Measured part by part against Euro house (18 Nov): the 808 and log drum trimmed 3 dB, the recorded snare lifted 4 dB. Still a little off: the trap pad sits about 9 dB under the hook, the reggaeton marimba 3 dB under the house hooks |
| Sound library | Added 18 Nov from Versilian's public-domain libraries: trumpet and trombone (ska's horns), flute (bossa), tenor sax (café jazz). 19 Nov: clarinet, solo violin, harp, glockenspiel, harmonica and ocarina. Still missing: nylon guitar, electric piano, real room reverbs. VSCO 2 CE also has string sections, oboe and French horn, not yet used. Leads from Linux music software: the FluidR3 and MuseScore General sound fonts (believed MIT, licence to verify before use) for nylon guitar and electric piano |
| Synth voices and the voice (step 24, 19 Nov) | Built: analog lead, soft square, synth brass, talk box, soft FM bells and a wordless voice for tunes; a string ensemble and a choir for pads; an acid line for some house basses. Each follows the colour space and is level-matched (`npm run check:voices`, and the lab page `lab/voices.html` to audition them with colour sliders). The tune is now sung: scoops, slides, vibrato, swells and falls, carried out by the voices, leads and recorded winds and bowed strings. Not yet heard by the author; blind A/B against the recorded instruments still to do |
| Scat, consonants and varied chords (19 Nov, late) | After "the voice isn't just setting a pitch… t's, d's and k's" and "the underlying chords can feel a little repetitive": the tune now has consonants (held vowels, a syllable on every note, or scat, by section and style); scat re-rhythms the tune ("da-daa", "dat") and adds soft ghost notes; the voice sounds clicks, pops and hisses a few ms ahead of the beat and stops notes on a closing "t"; winds, brass, bowed strings and synth leads borrow them as tonguing, bite and a filter click. Chords vary on repeats (a relative sharing two notes, a borrowed iv, a dominant into a new section) where the tune still fits: about 8–15% of bars, more as the journey goes on; never the first time round. Tested (`tests/unit/harmony.test.ts`, scat in `sing.test.ts`, `check:voices` 46/46); not yet heard |
| Air and earth (19 Nov, late) | Two new dimensions: space (close ↔ as mixed ↔ vast: the reverb dries or a long hall opens, the image narrows or widens, the echoes grow) and grit (clean ↔ driven: the music and drums crunched in parallel through an amp-like tone). An Earth ↔ Air lever beside Richness; two new places, Clouds (air) and Quarry (earth); the four humours named in the map's corners. Brass borrows the voice's mouth as a plunger mute ("wah" on a w). Checked: `npm run check:elements` (tail, width, harmonics, loudness within 2 LU), unit tests; not yet heard |
| The noise map for choices; the groove part by part (19 Nov, late) | The composer's choices (scat, ghost notes, re-rhythming, ornaments, chord swaps) were seeded coin tosses per bar; now each is weighted by a smooth lean from the order field over about eight bars (`phraseLean`), so the music gets bolder and plainer in waves, with the per-bar toss on top. At most one grace note a bar. Swing per part: a style's feel says how much of the swing each part takes and how far it sits ahead or behind (ska: hats and skank swing hardest, the skank on top of the beat, rimshot and bass laid back; ska's swing raised to 16–24%; café jazz's bass on top); the swing breathes with the noise map. Tested (`lean.test.ts`, `groove-feel.test.ts`); not yet heard |
| Guitars and the guitar bands (19 Nov, late) | A plucked-string guitar (Karplus–Strong, computed per note and kept) into five amps (acoustic, clean, jangle, crunch, drive) and a bass guitar; chord shapes as a guitarist holds them, and power chords; strumming patterns with down and up strokes, dead "chk" strokes and palm mutes, swept string by string; a lead guitar that bends and shakes as a singer does; grit drives the amp harder at the same loudness (`npm run check:guitar`, 25 checks). Three new styles in a Guitar bands group: British beat (jangle strum, melodic bass), Grunge (palm-muted verses, open power-chord choruses, gritty), Metal (16th chugs, double kick, phrygian). Kit toms for fills in styles without hand drums (ska too). The taste model now also learns style groups. All 18 styles render at target (`check:sketch`). Not yet heard; metal's tune sits low under the guitars (−5 dB ridden) |
| The arrangement (19 Nov, late) | After "singers carry a tune that runs over the melody", "harmonies and backing singers… pseudo-echo" and "mini-fills by other instruments": backing singers (two voices, left and right) sing a harmony a third or sixth under the tune with its syllables, a counter-melody (moving while the tune holds, contrary, never a second or seventh from it; a descant above when there's room), soft oohs on the chord, and an echo of the call's end where the tune rests; each style's accent instrument (horns in ska, café jazz, boom-bap and Afro house; strings in disco, pop, deep house, garage, DnB, trap and bossa; synth brass in Euro house and reggaeton; a guitar in the guitar bands; vibes in lo-fi; piano in amapiano) punches phrase ends and answers the tune where it rests. Ska's tune is now the voice by default, the horns on accents. None of it in intros, builds or the first statement; in stretches, by the noise map; nothing a semitone from the tune, bass or chords (`tests/unit/arrange.test.ts`). Bass notes and lead-ins now stop at the bar line. Levels set by reasoning (backing about 9 dB under the lead), not yet measured or heard |
| From play, 19 Nov (late night) | Heard: "scat and consonants… definitely adding something", the voice "a better feel" but wants "a bit more crispness"; earth "too scratchy at the bottom ends"; air "could be more open"; guitars "good for grunge, less so for British beat"; metal "needs the arrangement layer"; British beat "needs a more complex bass line", café jazz and bossa too. Done: grit drives only the middle (the bass and kick stay clean, a second pole off the fizz); air a longer hall (7 s), wider, a sheen on top; the jangle a clean twelve-string; metal's twin guitars harmonise the tune and its rhythm guitar sits 4 dB back; the voice's consonants louder and its top brighter; a melodic bass (chord tones on the beats, passing notes, octave leaps, ghost notes) for British beat; a vocabulary of walks for café jazz (up the scale, down from the octave, enclosures, a two-feel, the skip); more bossa riffs, changing at phrase ends (`tests/unit/bass.test.ts`). Not yet heard |
| Soul and funk (20 Nov, early) | After "three obvious omissions: Motown and James Brown soul and funk": a Soul & funk group. Motown (the snare on every beat, the tambourine on two and four, a busy melodic bass, guitar chops on the backbeat, strings on the accents, backing singers), Funky soul (a one-chord ninth vamp, the chicken scratch on the guitar's top strings, the bass on the one with space and ghost notes, ghost notes on the snare, horn hits), Funk (a popping syncopated bass, electric piano stabs, 16th hats with an open hat, synth brass). Under a guitar's chord shape the pad now leaves out notes that would rub with it. The taste model weighs style groups more (21 styles). Tested (`tests/unit/soul.test.ts`); not yet heard |
| Disco, Euro-disco pop and the air styles (20 Nov) | Disco (four on the floor, the open hat on every off-beat, the octave bass, a 16th guitar scratch, strings on the accents and as a pad), Euro-disco pop (a pumping 8th-note piano, a melodic bass, the disco beat, backing singers stacked in two harmonies, minor-tinged progressions landing major), Furniture music (no drums, a low held bass, soft seventh chords on beat two swaying between two without resolving, the tune on the piano, vast space, barely any arrangement) and Celtic air (no drums, a drone on the home note and its fifth, a choir pad, a harp answering, a voice with stacked harmonies, a long hall). A style's appetite for arrangement; drumless styles keep their drums out of shared sections. The turnaround now turns a minor v into V7. Tested (`tests/unit/disco-air.test.ts`); not yet heard |
| Horns (20 Nov) | After "ska's horns… need more punch and brass… more bip": the trumpet and trombone tongue every note (a slur becomes a soft re-tongue), short notes stop dead, a harder accent and louder blat, a bright bite as each note speaks; scoops and falls kept (`check:voices`, 50 checks) |
| The tune with a sharp beat (20 Nov) | After "slurring the lead across the rhythm sounds lazy… a vocalist would hit and emphasise or phrase with the beat" (ska: "an orchestral player playing notes, but not joining the rhythm"): in the sharp-beat styles (ska, funk, soul, Motown, disco, the guitar bands) the tune is detached (notes clipped to half to three quarters, held ones to 80%), accented harder with the beat and on the off-beat 8ths, sung on a syllable every note, with a third as many slides, scoops and swells and vibrato only on the longest notes; in ska it swings with the skank and sits on top of the beat with it. Liked on 20 Nov: funky soul, Euro-disco pop. Tested (`sing.test.ts`); not yet heard |
| The music stack completed (20 Nov, second session) | After "most things worked"; Motown "lacked the melodic side… a plaintive crying out"; "something more raw on the folk side"; "structural silence"; "crooner style… call-and-response"; "lorem ipsum… sing in latin"; the elements on the map: (1) fire, water, air and earth at the map's edges (hot, dry, cold, wet in the corners), a Forge scene, the map's left and right leaning earth and air; (2) crooner phrasing (behind the beat, line ends held with swell and late vibrato), open tune rhythms with room, every call answered by the group or the band, Motown's tune crying out (a leap to its long top note) and sighing down, a Swing crooner style; (3) structural silence: stop-time, a pause before the chorus, an a cappella bar, the false ending, by each style's appetite; (4) Pub folk (banjo, tin whistle, accordion, oom-pah, polka strum, gang vocals) in a Folk group; (5) the chorus sings its own Latin-like lyric, the same syllables on the same notes every time; (6) three-four and six-eight (bars of twelve steps at a scaled tempo, their own players): an Irish jig and a musette waltz; (7) a verse in its own progression (Euro-disco pop's verses in the relative minor under a major chorus), the tune refitted. Not yet in triple time: the arrangement, chord variation, silences, scenery's drum reshaping. All tested; not yet heard |
| The effort of holding a note (20 Nov) | After held hook notes sounded "a bit plasticky… real instruments and the voice trill and become a little more chaotic the longer it is held": every singing instrument (voice, synth leads, whistle, accordion, recorded winds, horns and violin, the lead guitar) now wanders in pitch, more the longer, higher and louder the note; trembles after half a second; its vibrato's speed and width drift; its breath flickers. Smooth noise, different on every note; short notes clean (`check:voices`: a long high voice note wavers 3 cents early, 11 late, still in tune on average). The Irish jig leads with the whistle: the fiddle sample sat 7 dB under the band in the hip-hop mix (it may sit low in other styles using that mix too). Not yet heard |
| From play, 20 Nov (evening) | Heard: the swing crooner's bass "really heavy… should be in the background"; furniture music's bass a little forward; the jig and even the waltz "clipping the instruments too much"; "a thin bass whereas we used to have a richer thicker bass"; "a strings-like sound in Motown which feels really odd". Found and fixed: the bass guitar's 70 Hz high-pass cut away its fundamental, and the plucked string alone had a twelfth of its energy below 80 Hz (the synth bass two thirds): now a 28 Hz high-pass, a low shelf and the fundamental blended in with the pluck (68%, `check:guitar`); bass notes ring over the bar line again unless they would clash; an upright bass for the crooner, set 4 dB back, furniture music's bass 3 dB back; notes stopped dead (the words' closing consonants, short syllables) only in the sharp-beat styles and scat, the jig's and waltz's tunes held longer; Motown's answers from the horns, not the synthesised strings. The crooner's tune now sits 1.6 dB above the band unridden (was 2.3 under) |
| From play, 20 Nov (late) | Heard: furniture music's bass still forward; crooning good; the bass "has more interest"; Motown "still isn't getting there… Four Tops, Three Degrees, Otis Redding"; pub folk "a bit like German oompah"; the jig's "oompah pulse… the chord rhythm lacks energy, like a beginner guitarist"; Euro-disco's bass "was better yesterday". Done: furniture music's bass 8 dB back; pub folk drives (a banjo in 16ths with the backbeat chopped, the bass in 8ths, a hard backbeat, the tambourine); the jig's strumming a vocabulary (chops, pushes across the beat, the three-against-two at phrase ends), its bass only on the one with pickups, a bodhrán-like drum with shifting accents and rolls; Motown back on the beat with rhythmic lines, the cry, gospel melismas, the group's answers, handclaps; a Soul ballad in twelve-eight (triplet piano, the backbeat on the second big beat, gospel runs); the bass guitar's body chosen per style (disco and Euro-disco pop picked and punchy, as before, level-matched) |
| The hook (20 Nov, night) | The author: the hook sound decides the first reaction; "sometimes it turns into wah-wah on the purer instruments… for the electro styles the original instrument is better, for the organic styles the voices are better, but they need to be attached to more realistic sounding instruments… I can't tell where the issue is". Found: every wind, string and synth took the whole of the singer's phrasing (a soft swell on every syllable, swells, scoops, glides, vibrato and effort). Now each instrument takes only its own part (`Playing`, `PLAYINGS` in voice.ts): a clarinet, flute, ocarina or whistle tongues cleanly and slurs without gliding, with a shallow vibrato; a sax or harmonica bends; a violin slides and swells; horns scoop and fall; the voice does everything (`check:voices`, 64). A hook lab (`lab/hook.html`, `check:hook`): a real chorus tune on any instrument seven ways (plain, tongued, as played, the full singer, the voice, voice and instrument, the old way) and blind pairs tallied, to find the rest by ear. Also: the soul ballad's piano a soft chord on each big beat with the triplets rolled through it (it stomped); Motown's chords on the piano, on every beat and varied (the guitar chop was the same every bar), its tambourine and claps softer, its bass punchier. Next, from the lab's answers: whether the hook should be a riff on an instrument and a line for the voice, and where to look for more realistic instruments |
| Chorus words off (20 Nov, night) | The author: "something still seems off on the hooks in a lot of places. Yesterday's session was clearer and cleaner without the added phrasing… leave it as a flag". The Latin-like chorus words are now a switch (More controls, Chorus words; also in the hook lab), off by default: the choruses sing on syllables as on 19 Nov. Everything else stays (each instrument's own part of the phrasing, the effort of held notes) |
| Motown rebuilt; no key change in funk (20 Nov, night) | The author: "Motown still doesn't sound like Motown at all… you nailed Funky soul completely… too much dull chords… doesn't have the harmony feel or dance-ability… more of the funk and gospel feel. Can you start again"; turning the Latin words off "definitely better… the cause of my issue with the hook"; funky soul and funk "shouldn't have a key change"; the soul ballad "a bit more funk". Motown rebuilt on funky soul's machinery: the kick on every beat, the snare on every beat with ghost notes, the tambourine and claps on two and four, 16th hats with a little swing; a new busy, syncopated bass (octave pops, the major sixth, ghost notes, chromatic approaches: `jamersonBass`); the guitar chopping two and four among dead scratches; gospel progressions (I–IV–I–V, the plagal vamp, ii–V–I–IV) with sevenths; the group singing oohs under every chorus in stacked harmony and answering the lead; a lead that cries and runs, sung through. Funky soul and funk never lift the key (`noLift`). The soul ballad: the kick moving, ghost snares and hats, a syncopated bass pushing into each chord. Pads and the keys' answers now clear any rub with a busy bass or a guitar's chord shape |
| Motown: the gospel organ, the mix, the crooner's lead (20 Nov, night) | The author: "I'm not sure I hear the gospel chords… the rhythm feels too dominant in the mix… [not] the call-and-respond. The lead needs a bit more of the crooner feel." A gospel organ (drawbars, a key click, a rotating speaker's shimmer; `Organ`, level-matched to the saw pad) holds the chords under every section with chords (`padUnder`); Motown's mix its own (`levels`: the drums, bass and guitar 3–4 dB back, the organ and the group 4 dB up, the horns 2); the lead back on the open, crooner-like lines (held, a touch behind the beat) so the group and horns answer each call; the group's oohs carry on under the held notes and pauses |
| What made Motown, carried on (20 Nov, night) | Heard: Motown "a lot lot better… really nice sounds and sophistication"; "quite spectacular the difference it's making". The four ingredients (a chord bed under every section, a group under each chorus answering the lead, a lead with room, the harmony in front of the rhythm) carried to: Euro-disco pop (strings under everything, the group answering, some tunes with room: `rhythms: 'mixed'`, the rhythm 1.5–2 dB back), disco (strings under, the group answering, the drums kept forward), the soul ballad (the organ under, the group's oohs and answers: a first arrangement for triple time, `tripleBacking`), the swing crooner (strings under), bossa nova and café jazz (a soft string or choir bed). Tested (`bed.test.ts`); all six render at target |
| Euro-disco pop and disco rebalanced (20 Nov, night) | Heard: "working really really great"; Euro-disco pop "needs more bass and better balance… the lead is too strong over the beat". The hook rider held the tune a fixed amount over the whole band, so bringing the strings and group up lifted the tune too: a style can now set where the rider holds it (`hookTrim`). Euro-disco pop: the beat back at full strength, the bass 2.5 dB up with more body (0.6), the piano 1.5 dB back, the tune held 2.5 dB lower (now 4.9 dB under the band, ridden, from 2.5). Disco: the bass 1.5 dB up with a little more body, the tune 1.5 dB lower (3.2 dB under, from 2.4) |
| Disco modes again; pub folk with Motown's ingredients (20 Nov, night) | Heard: both disco modes "can still boost the bass a bit more and tone down the lead (is the lead balanced against the chorus: Motown really hit the spot on this)"; pub folk "still feels a little dull". Disco: the bass 3 dB up, the group 5 dB up, the tune held 3 dB lower (4.3 dB under the band, ridden). Euro-disco pop: the bass 4 dB up, the group 5 dB up, the tune held 4 dB lower (6.3 dB under). Pub folk, Motown's ingredients folk-style: an accordion holding the chords under everything (`pad: 'accordion'`, level-matched), a singer leading with the gang shouting back, the tin whistle answering in the gaps (`accent: 'whistle'`), some tunes with room, the banjo 2 dB back and the bed and the gang forward |
| Disco modes restored (20 Nov, night) | Heard: "still not getting enough dance punch in the two disco formats… it was good before so perhaps remove these Motown mods as unnecessary". Disco and Euro-disco pop are back as they were before the Motown ingredients (no strings bed under every section, no group answering, no open tune rhythms, no rider or level changes), with the bass 2 dB up. Lesson: the Motown ingredients suit songs built on a lead and a group (Motown, the soul ballad, crooners, folk), not dance music, where the beat leads |
| Pub folk raucous (20 Nov, night) | Heard: "too quick… very messy tempo-wise… less bass (too heavy)… raucous, with the lead struggling to be heard above the rhythm guitar… the organics of a drunken pub scene… more shouty and less clean". Tempo 104–124 (from 132–168); the bass 5 dB back with less body; the singer held 3 dB lower against the band (5 dB under, ridden), the banjo and whistle up; every player's timing drifting twice as far (`looseness`, the kick still anchoring); the gang ragged (each in a little early or late); grit 0.45 and a close room; the voice rasps with grit, after the mouth, like a voice shouted into a microphone (twice the energy above 2.5 kHz at grit 0.5, the same loudness: `check:voices`, 71) |
| Pub folk's bass, the jig's mix, rasp in the instruments (20 Nov, night) | Heard: pub folk "a bit too pedestrian, the bass in particular (could be a plucked double bass)"; the jig's "rhythm guitar too prominent… add some rasp here too, it's really an organic sound". Pub folk: a plucked upright double bass playing the melodic line (chord tones on the beats, walking into the changes, octave leaps, ghost notes) in place of root 8ths, 3 dB further forward than the root 8ths were; tempo 118–138. The jig: its guitar 4 dB back; grit 0.35. Grit now roughens the instruments too: a bowed string scratches and a pipe breathes under the whole note, more at its start (`rasp`; the fiddle's scratch 18 dB under its note at grit 0.5, `check:voices`, 72), the whistle's breath grows with grit, and the tongued attacks are rougher |
| A bodhrán, a vibraslap, the quarry tamed (20 Nov, night) | Asked for: "a bodhrán for the Irish jig"; "tambourine and maracas/shakers and a vibraslap"; the quarry "overdriving unpleasantly… as the styles meander through the scenes quarry really jars". A synthesised bodhrán (open, pressed and tip strokes, the skin settling in pitch, the stick's click; level-matched to the kick) plays the jig in place of the kit: the open stroke on the two big beats, tips and pressed strokes between, the pitch moving bar to bar, triplet rolls into the turn. A synthesised vibraslap (a slowing, dying rattle) ends some phrases in funk, funky soul, ska and reggaeton. The recorded set already had tambourine, shakers, maracas (the large shaker) and cabasa: maracas added to bossa nova, a tambourine shake to pub folk's choruses (tambourine and shakers already in Motown, disco, pub folk, amapiano, house, garage, bossa). Both new drums ride in the percussion part (`PercussionRouter`). The quarry: grit 0.65 → 0.28, closeness and darkness halved, an 8-bar slide in, never taken unasked (`WANDERS`, and not a "this feels off" contrast); the mixer's fuzz milder for every gritty place |
| Loose ends (20 Nov, night) | Metal's tune 4 dB up (it sat 11 dB under the wall of guitars, more than the rider makes up: now −3.2 dB ridden); the recorded fiddle 4 dB up in the hip-hop mix (the jig: −2.1 dB ridden); MIDI files written in 3/4 and 6/8 with the bars and lengths in the style's own beats, the bodhrán on the congas; the jig and the waltz with silences and chords varied on repeats (soul ballad, chanson and jig given an appetite for silence); `check:soak` runs each listening mode for ten minutes in the real app (stalls, gaps of silence, the audio clock, pieces moving on, page errors): all clean; the album's audio clock fell 2.0 s behind once while other checks loaded the machine, and kept to 0.02 s when re-run alone (`?modes=album`) |
| Keep that (step 41) | "Record what you just heard": the recorder listens from Play, keeping the last three minutes (audio as 16-bit, and the notes). ⟲ Keep that (J), with 30 s, 1 or 2 min beside it, saves what was just heard, mastered, with its MIDI. Record carries on from now as before |
| The noise map under the lid (step 42) | A panel (now under Advanced): how loosely each of eight players plays, bar by bar (cool tight, warm loose), and what the composer leans towards for eight kinds of choice (scat, phrasing, bass fills, strums, arranging, chord swaps, silences, swing), with a cursor and the sections. Drag to paint bars tighter (or looser, or Shift); Re-roll; Area size ×¼ to ×4. The map's areas now count for the sound: each player's drift 0.5× to 1.5× the Variation lever by its area (1× on average). The playing follows at once; the composer's leans from the next time round |
| The road view (step 26, first version) | In the timeline's place (Road / Timeline, or V): driving into the music. Posts on the beat, a tall lit one at each bar; the next ten bars on the road ahead, so what's coming arrives from the horizon: each scene's verges and horizon (the town, hedged lanes and trees, rolling hills, a lake under mountains, a castle, cloud banks, cut stone, chimneys and furnace glow), signposts for sections, rounds, the next piece, an exit two bars before a change of scenery, and what you've asked for. Mood is the time of day (stars at night), warmth the light and the sun, air a wider sky with more cloud, earth dust and rough verges; a build climbs a crest and the drop flashes over it; streaks at the sides as the energy rises; the car drifts as the music moves on the map. `lab/road.html` shows each scene |
| The drive centre (20 Nov, the author: "a good start… almost a drive centre, possibly with the styles/directions around the outside and then some dials to act as controls") | In the road view: the styles as turnings either side of the road (darker and earthier groups to the left: hip-hop, mellow, guitar bands, folk; brighter to the right: dance, soul and funk, pop and global, and Surprise me), the style list below hidden; a dashboard of six dials under the road (energy as a speedometer, its needle following the piece until you turn it; mood, richness, earth and air, variation, each time round), dragged, wheeled or keyed, working the same levers as the sliders. Signs stay in view on a bend |
| Each style's own country (20 Nov: "different images for the styles") | The motorway, the piece's home ground, shows the style's country on the horizon and the verges (`src/ui/looks.ts`): house and disco a city at night, its windows lit in pink and cyan; drum & bass a darker, taller city; hip-hop tower blocks and water towers; bossa, reggaeton, amapiano and Afro house the coast with palms; Euro pop the sea; café jazz, the waltz, the crooner and furniture music mansard roofs and chimney pots; folk fields, dry-stone walls, sheep, a village spire; British beat and ska terraced streets; grunge and metal dark peaks and pines; soul and funk downtown neon. Windows light as the mood darkens. The detours keep their own scenes. Each frame 2–4 ms (`lab/road.html`) |
| Listen and Advanced; tracks (20 Nov, the author: "'love it' to 'change it'… a 'stay here' above… a 'track list' sort of feel… limit tracks to about 180 to 200 seconds… a bit longer for House or Furniture music – but nothing more than 400 seconds… unless we have a 'stay here' turned on. Then Play, Keep, and Record and 'Listen as' sit together… everything else into an 'Advanced' tab") | Two tabs. **Listen**: the road with its turnings; the slider from love it to change it, Stay here above it and Change it ⏭ below; Play, Keep, Record, Keep that and Listen as together; the tracks; recordings and kept pieces. **Advanced**: the dials, the reactions, scenery, the full style list, the colour map and levers, More controls, the noise map, what Kumobeat has learned. **Tracks**: in every mode (the drive too, now) the next track comes by itself after its time, at the next phrase line; Stay here holds it. Lengths since "3 minutes might be on the longer side, 150 seconds might be OK": 140–160 s, house 210–300, furniture music 240–360 (`Family.track`), never past 400. A DJ set's next track is sometimes another style you like, chosen when the track starts and shown as Up next (click it, or Change it, to go now); the list shows the last four tracks with how long they played, the one playing with its time, length and progress |
| Stacked tracks fixed; Surprise me as a setting (20 Nov, late) | Heard: "I am getting overlaps on the tracks"; "very yukky funky soul, or… two tracks playing on top of each other". A bug: while the next track was being composed, a change into another style (Surprise me, a DJ set) wasn't recognised as already coming, so the next track was asked for again every frame and several started on top of each other; now one change at a time, and Change it pressed again while one is on its way says so (browser check: pressed twice, never more than two pieces sounding). For a while the drive ended each track cleanly instead of blending; with the bug fixed, the author: "keep the 'drive' interpolated transition", so the blend is back (and the clean ending removed). **Surprise me** ("pick styles/track types for me… just be the setting… We can still click 'Change it' to move to the next 'Surprise track'"): a setting (lit amber), each next track's style picked from your taste and shown as Up next; the track playing carries on; choosing a style turns it off |
| The tweakers and the rejection model (20 Nov, late) | The author: "four little 'tweakers'… a rejection of one of 'rhythm', 'bass', 'lead' or 'drums' so it gets moved to a new instrument or variation… where a track is rejected, that should reduce the likelihood of the style (or if a scene has recently switched – then that scene) recurring. A rejection model… is easier than a selection model where you have to interact more when actually you just want to sit back and enjoy." Built (`src/app/rejections.ts`): each rejection multiplies the chance of what was rejected by 0.45 (never below 0.05; fading to half in three weeks; an instrument rejected in another style counts half). Used where the lead is chosen (`hookFor`), where the next style is chosen (`proposeStyle`: Surprise me, DJ sets), where scenes are chosen (`setSceneWelcome`), and for each new track's bass, rhythm and kit. The tweakers: another instrument where the style has one that suits, and always a new take of that part's pattern (`tweaks`: the part's choices reseeded, the tune untouched; `tweaks.test.ts`). What Kumobeat has learned ends "Less often now: …"; Forget it clears it |
| The browser check's "freeze" (20 Nov, late) | Not the app: `check:browser` gave the runner a 120-second limit, which it also applied to Firefox, so about two minutes in Firefox was told to shut down; usually it carried on, but with the check's frequent progress posts it lost its network and never reported. The limit is now 1500 s, and the runner's listener gives up at the limit with "No results arrived" instead of waiting for ever. The check saves its progress as it goes (`progress.txt`), so a stall shows where |
| The critique, and the producer's angles (20 Nov, night) | The author: "too much of a style or it becomes one dimensional (the feeling after 180 seconds – particularly in the rhythm section)… If we were hit-makers or producers what other angles would be being built in?… more of a 'story'… ban cliched key-changing… Bach – that mix of complex into simple… Art Of Noise, Stromae, Bacharach, Sergio Mendes, Zaz, Kurt Weill, Bowie, Roxy Music, Paul Weller". Built, in order: (1) **no cheap key change** (no lift between times round or into the hills; a test keeps every style in its key); (2) **the song as a story** (`story.ts`): each section dressed for its part (the first verse close, its first half with the top end pared back; later verses fuller; choruses open, hats opening, a crash; a half-time turn where there's a middle eight or, failing one, the last verse-like section after the first chorus; the last chorus biggest, the group joining the tune an octave down); (3) **ear candy**: each piece's signature moment into its choruses (a reversed swell, a stab with a burst like an orchestra hit, a riser, an impact; synthesised, `Moments`) and once in some pieces a dropped beat before a chorus; a sameness measure (`sameness`); (4) **harmony with surprises** on repeats by each style's `adventure` (secondary dominants, ♭VI and ♭VII borrowed, a ♭III mediant; the dorian IV and the Neapolitan in minor), the chords holding through a surprise and the bass fitted around it; (5) **complex into simple**: the weave (backing singers in canon with the tune in a middle chorus) and the unison (the band on the tune's line to end the last chorus); (6) **four new styles**: French chanson (the pompe), country (the train beat), reggae (the one drop), Britpop (borrowed chords); strums now follow richness; (7) **the voice's persona**: a low verse lifting into the chorus, half-spoken verses, a twin voice. Not yet heard by the author |
| The dashboard (20 Nov, night) | The author: "these could be mixer sliders or levels… ^/v buttons… with a 'change' underneath"; "keep the mixers on the screen under the drive… almost like the dashboard… add a tempo one too"; "put the Stay here – Change it scale in the same block"; full screen with "a revert back"; "you don't need the car on the road"; "float the controllers alone over the road". Under the road: Rhythm, Bass, Lead, Drums (a meter each, ▲ ▼ your balance in 1.5 dB steps from −12 to +6, remembered for every piece; Change underneath: the tweak and a rejection), Tempo (▲ ▼ in 3% steps from 0.8× to 1.25×, gliding over two bars; the BPM, a light on the beat; click the BPM to go back), and the love-it ↔ change-it slider with Stay here and Change it. ⛶ or F: full screen, the road filling it and the dashboard floating over it as panes of glass; Esc to come back. No car: we're the driver |
| By-hand checks | Timing lab by ear; a background tab; opening a MIDI export in LMMS |
| Other listeners | The groove, the boom-bap kit and the taste for simplicity want testing with the people in their early twenties |

## Suggested next steps

**19 Dec (night): consonants made in the mouth, behind a switch** (`voiceTone.mouth`, `?mouth=on`, LEADS 23; round ten at
`/lab/voice-layers.html`: four pairs, Voices and hands, Britpop, Motown, Country). The sung voice's worklet gives the mouth's air an output
of its own, so a burst isn't shut off with the note; through the resonances side by side (Klatt's parallel branch). Every burst measured
within 1.5 dB of where it sat beside the voice (it was 27-91 dB under at the first try): its colour changes, not its level. Round
ten heard: 2 of 4 (Britpop, Country for it; Voices and hands, Motown against: "the reverb gives it quite an echo-y sound. Bit of top
hiss and boop at the bottom. B is cleaner and more spoken"; "less reverb"). Left off; Britpop "Too much bottle" either way.

**19 Dec (night): Voices and hands, a style of voice and rhythm** (`src/families/voices.ts`; the author: "I'd like to do 9 -
particularly the style build on voice and rhythm", and from LEADS 20: "just the rhythm and sounds of the voice… then add music but no
instruments… then… call-and-respond… lead voice over a choir"). No instruments: the voice alone to begin (35 of 40 pieces), the verse
half-spoken and told as a story over stomps (the cajón's bass) and claps (a single clap in the verse, the group's in the chorus: the
`stomp` groove, grooves.ts), the chorus answered by a group and sung with them, a choir growing chorus by chorus (backing notes a bar
2.9, 14.5, 16.2, 20.6), the voices alone before the last chorus. No producer's sweeps or stabs; shared sections play only what it has
(forms.ts), no middle eight (it is new chords), no unison (it needs a bass). 2.5 minutes on average; −14.0 LUFS, the voice 1.2 dB over
the hands and the singers ridden; its balance measured (lead −1.5, drums −5). On the road under Earthy and Green and wild. In the sketch
lab's "New to hear". *Not heard.*

**19 Dec (evening).** Round nine heard (LEADS 22): the voice without its rasp in every style ("the voice should not have the rasp. The
instruments can have it… cleaner and more natural over the top"; `?rasp=on`); the phrase's start the default (3 of 4); the gentler air left
off (1 of 4); English words the default though not told apart ("needs a fuller listen over time"; `?words=latin`). Phones: the silent
four seconds found (a note started a moment early fell before its chunk's render and threw; fixed, none in 9 runs, 2 in 10 before);
`?measure` now measures the voice new and old (on the computer the lead 1.5% of real time against 1.2%, the backing 1.7 against 1.1;
the phone not yet). Britpop's "bottle" still heard in every pair: to hear again without the rasp. *Not heard.*

**19 Dec (later): the styles the author listened to.** Each note turned into something measured and changed in the app, the old way
kept behind a flag (`families/trials.ts`; `?styles=before` for all of them). *Not heard.*
- *Builds* (Euro house's and Metal's "clap-climb to drop… cliched over time"): every build had rolled into the drop (40 of 40 Euro house
  pieces, 32 of 40 Metal). Now a piece rolls by a share (`BUILD_ROLL` 0.35, through the Variation dial); in the rest the groove carries
  under the rising layers and the drums stop for the last bar. Every style with builds. `?builds=old`.
- *Metal's guitars* (LEADS 24): the rhythm on a tight metal amp (the lows cut before the drive, less drive from the grit, the mids scooped,
  a presence peak): low mids 43% → 39%, bite 6% → 9%, crest 2.0 → 3.8, 1.1 dB quieter. The lead sustained like a driven string at volume
  (a held note's level a second in -6.4 dB → -0.2 against its start), a resonance after the amp where a wah sits (800-1600 Hz 25% → 26%),
  quick runs hammered on and pulled off as loud as picked notes, a long note after a leap slid into (two in three). `?metal=old`.
- *Musette waltz* ("plodding… sounds like a stomp"): the kick only at the top of each phrase, and soft; a swish on two and three, two a
  hair early; the bass shorter and lighter. Measured: the low end of beat one no longer stands out (+0.1/+0.3 dB → +0.4/+0.6 for beats
  two and three against it); attacks 15% softer. `?waltz=old`.
- *French chanson*: no middle (every piece had eight bars without the tune, often a strip and a bridge after them); the accordion held
  under the choruses (it was the pad's choice, but no section had a pad); the voice 2 dB up. `?chanson=old`.
- *Celtic air* ("the chorus could come up more"): its chorus 0.8-1.0 dB over the verse → 3.0-3.3 (the fader ridden with the energy,
  `crescendo` 8; the chorus's energy up; the tune 2 dB up, the backing 2 back). `?celtic=old`.
- *Country's verse told as a story* (the author: "Country vocal lead though isn't very 'country music' ish - country is more Rawhide or
  Stand by your man story telling"; `Family.tells`): its own verse tune in nearly every piece, in a storyteller's rhythms, recited.
  Measured over 40 pieces: notes a bar 3.7 → 4.9, repeated notes 45% → 51%, phrases coming in before the beat 34% → 61%, range 6.9 →
  5.8 semitones; pieces with their own verse 28 → 31. `?country=old`.
- *Euro-disco's bass* ("very familiar on repeated playings"): three rhythms, each in 17-21 of 30 pieces → nine, the verse's and the
  chorus's each the piece's own (the commonest now in 14 of 30, 6% of bars). `?discobass=old`.
- *Metal's lead taut* (the author: "By down the string I meant one string played closer to the bridge which is the common more taught
  sound that many metal guitarists use"): picked close to the bridge, heard by the bridge pickup (LEADS 24: a small change after the
  drive, 2 points more over 2 kHz). In `?metal=old`.

**19 Dec (overnight).** Round nine ready at `/lab/voice-layers.html`: a phrase begun as a singer begins one (the "boop": real singers
start a semitone under and glide up, at full level at once; ours was on the note at once and slower to come up) and gentler air at the
ends (LEADS 22). The sketch lab has a "New to hear" list (the voice first, a spoken verse, both) and says what to listen for and when.
*Not heard.*
Also in round nine: the words in English (LEADS 23: common words in simple lines, rhymed, the stresses on the beats; English's vowels,
its moving ones, a "y" and an English "r"), `?words=english` in the app. Consonants made in the mouth tried and taken out (bursts through
the mouth came out under the note's own rise and fall: the worklet needs an output for the mouth's air; LEADS 23). *Not heard.*

 The sung voice on a few worklets a singer (the cost: a Britpop offline 68 s → 49; the same sound). Round eight heard
(LEADS 22): the singer's octave by the tune the default, down only (Soul ballad's high tune brought down, chosen; Britpop's low one left,
as chosen); more air at the ends left off (3 of 4, but "too much rasp (sounds like a sore throat)", "fuzz/rattle"; a gentler one next); the
backing singers on the new voice kept. New: "a big 'boop' sound right at the start of the phrase… like a trumpet burp": the next lead,
not yet measured cleanly.


- *Done, in the app (the default):* the new voice (round six, 3 of 4), the band's grit kept off it, the singers out of the short room
  (round seven, 3 of 4); `?voice=old` for the voice before, `?room=on` for the room.
- *Done, in some pieces (new pieces; saved ones keep their notes):* the voice first (the intro's phrase sung alone, then the band; 0.15 of
  pieces at the usual Variation) and a spoken verse (the first verse said over the drums and bass; 0.12). To hear them at
  `/lab/sketch.html`: Motown seed 2, Grunge seed 2, Swing crooner seed 2 (the voice first); Ska seed 3, Wall of sound seed 2, UK garage
  seed 1 (a spoken verse); Celtic air seed 2 and Drum & bass seed 2 (both). *Not heard.*
- *Ready to hear:* round eight at `/lab/voice-layers.html`, eight pairs: more air at the ends of the range (Britpop, Soul ballad, Grunge,
  Country), the singer's octave by the tune (Soul ballad, Britpop), the backing singers and choir on the new voice or the old (Motown,
  Britpop). Each switch off (or, for the backing singers, as now) until heard.
- *Done (late, 18 Dec):* the new voice's cost: each singer on a few worklets reused note after note, not one a note (LEADS 22): a Britpop
  offline 68 s → 49 (the old voice 50-53), Soul ballad 48 → 32 (old 30); the same sound (to rounding; the rasp's very top -40 dB at worst).
  Phones not yet measured with the new voice.
- *Found, not the voice's:* on phones (rendering ahead), now and then a four-second chunk fails to render and is silent (`check:ahead`,
  Euro pop in Lite: 2 of 9 runs of the code before this change, 1 of 5 after it; an error thrown in the recorded instruments' `play`,
  sampler.ts, caught as "Rendering ahead:" and passed over). Not yet found which note.
- *Still open:* a trace of trumpet low and the flute high until round eight is heard; consonants made by the mouth's own movement
  rather than bursts; real words in English; a whole style of voice and rhythm (Voices and hands, 19 Dec evening); the ccMixter references, by hand.

**18 Dec.** Round six heard: "The new voice is better… implement that as the default so i can get used to listening to it". The sung
voice is the default, with the band's grit kept off it (`?voice=old` for both as they were). Still "the 'singing into a bottle' sound
with the Britpop": the singers' short room (0.45 s, through the drums' bus, crunched in Britpop and Grunge) measured at -11 dB of the
voice alone; `voiceTone.open` keeps them out of it. Round seven: out of the room chosen 3 of 4 (not Country), the default since (`?room=on` for
it). "I think we're probably settled on new voices." Left: a trace of trumpet low, flute-like high in Soul ballad, the render's cost. Measured: both where the tune sits at a
singer's end (Britpop's verse B2, Soul ballad C5), and the voice there much cleaner than real singers. Round eight at
`/lab/voice-layers.html`: more air at the ends (`voiceTone.air`), the singer's octave by the tune (`voiceTone.home`), the backing singers
and choir on the new voice or the old (`voiceSource.backing`); all as the app had them until heard. *Not heard.*

**17 Dec (evening).** A new voice (LEADS 22): measured against untrained singers (Vocadito, CC BY 4.0, measured only) beside VocalSet's
trained ones; built as a voice is (the folds' pulses through six narrow resonances and the nose, brighter as it's sung harder, gliding
between vowels), behind `?voice=next` (`voiceSource.next`), the old voice still the default. Round six at `/lab/voice-layers.html`: the
old against the new, four blind pairs. *Not heard.*

**17 Dec.** The voice before 16 Dec the default again (heard: the new one "more like a saxophone"; `?voice=new`). The old voice, layer by
layer (LEADS 20): four natural sounds over it (a breath before a phrase, the breath giving out, breath-stops, a breathy release), off in
the app, tried blind at `/lab/voice-layers.html`: the voice alone, a cappella, with the beat, with the band. Round one heard: the layers don't help while the base tone isn't a voice's (flute, horn, drain pipe). Measured: the old voice
lacks the singer's formant (2.5-3 kHz; 25-51 dB short); fitted (error against VocalSet 17.7 to 5.1 dB high, 21.6 to 6.6 low) and in
the lab's round two (LEADS 21), off in the app. Round two: the ring chosen 3 of 4; "the low voice is more off" (a lawnmower,
a cello/trumpet). Measured: his fundamental 47% of the sound (men's 11%) and far too clean (58 dB against 39); matched (fundamental, the
breath through the ring) in round three, error 4.5 dB. Round three: matched chosen 3 of 4; "vibraphone elements… a few clicks…
higher notes drifts". Measured: the clicks are the buzz's own (one tick a pulse; real singers none), fixed in round four (`smooth`);
the voice's loudness steadier than a singer's (0.1-0.3 dB against 0.9-1.1 with vibrato), not yet changed; higher notes' tone not the
drift. Round four: smoothing not heard as better (1 of 4); Britpop's low voice "not working at all", Country's much better.
Found: Britpop's grit puts the whole voice through a saturator (error 4.5 to 8.4 dB); kept off it in round five (`clean`). Waiting on the
author's ear.
`dist/` built from `0602976` (the old voice back) awaits upload.

**Where we are (the end of 16 Dec).** `dist/` built from `6b17d9c` for the author to upload after `git push` (STATUS's own commit
after it). In it, since the last upload (`506a1bb`): rhyme by vowel and words in the verses; the voice fitted to VocalSet's singers
(LEADS 18), **heard and turned off** (the author: "more like a saxophone than a voice… We had it better before"; the voice before
16 Dec the default again, the new one behind `?voice=new`); the learned voice with its rasp (Advanced, Lead sound:
Learned); the electric guitars' strings from NSynth (LEADS 19; `?guitar=old` back). Earlier on 16 Dec and in the upload before: the
verse phrased and words first, the chorus breathing, gospel's runs and vamp, country's rhythm section and heartstrings, the voice made a
person's (LEADS 17), Style fusion on the board. *None of it heard yet*: the author listens in sets, not on lab pages. Training data in
`private/training/` (VocalSet 2.7 GB, NSynth's electric guitars 2.3 GB; git-ignored), kept to rebuild the tables. **Next: the sensors**
(the phone's motion setting the tempo first, then listening to the room, then phones together); the author: "Still to do sensors".
check:browser's "taking a turning changes the style" failed twice and then passed (flaky), and check:ahead's "paused and back" once.

**Where we are (the end of 1 Dec, the tenth session).** `dist/` was built at the end of 1 Dec from `2dd0148` for the author to upload
(fusion and the lead-out in it by link only). This session: Surprise me and Playing around; then the photo, from colour to scene
matching (eighteen named looks, rhythms, ninths, decided in steps, corrected by the author on 47 of their photos, kept in `private/photos`);
a track from a picture (tempo, looseness, grain, a second style); two styles in one song worked on by ear in two blind rounds (the
second's groove on its own drum kit chosen); then Style fusion (`?fusion=1`, partners by beat) and a lead-out on the drive (`?leadout=1`),
both *not heard*. The author, at the end: "The photo stuff has moved us on in terms of the fusion idea, but I think it will still need work
downstream, but can be parked for now." Waiting on the author: a fuller listen to fusion and the lead-out when they choose. **Next session:
the sensors** (the author: "we'll move on to sensor tomorrow"): the motion sensors' pace setting the tempo first, then listening to the
room, then phones playing together (DIRECTIONS 20).

**Before that (the end of 30 Nov, the ninth session).** `dist/` was built from `5064fa7` for the author to upload (`npm run build` makes it
again; `dist/` isn't in git). This session: a longer listen (27 Nov) and the fixes it asked for; another (30 Nov), then the hook first by
default, the repeated catch, the remaining watermarks, a pre-chorus, the darker verse in half time and the theme developed; then the phone
chapter's first part, the phone glitching at and between changes of track: measured on the phone over the home network, and fixed by
rendering ahead. **Next session: the sensors** (the author's choice): the motion sensors' pace setting the tempo first, then listening to the
room, then phones playing together; the photo to music in the app alongside.

**Scene matching (1 Dec, later; `src/app/scene.ts`, `lab/photo.html`).** The author tried the photo page on landscapes: colour alone was
"too random", Grunge, the jig and Britpop coming up a lot (measured: only mood was set for every style, so most sat on one spot). Now a
picture is read as a set is lit and dressed and lands on one of sixteen named looks (Golden hour, Blue hour, Neon night, Noir, Blockbuster,
Scandi calm, Industrial, Mid-century, Pastel, Earthy, Green and wild, Carnival, Candlelit, Misty, Wide open, Bright day), from its light,
contrast, colour, warmth, shares of greys, greens, earth, pastels, sky, neon and teal-against-orange, and straight lines against edges going
every way. Two rhythms: bands down the picture (the horizon, low is a big sky) and uprights across it (how many: the pace; how evenly
spaced: steady or loose). The ninths each get a look: whether the picture is of a piece, a middle of its own, a second look. Each look has
styles chosen by hand (every style in at least one); two come from the main look, picked by the rhythm against each style's tempo and
swing, the third from a near second look. The page names the look, draws the ninths and the horizon, and its links open the app at the
picture's mood, richness and earth or air (`?richness=&element=`, new). Tested on painted pictures only (thirteen land on their own look,
`scene.test.ts`); **not tried on real photos**: the thresholds are guesses. The colour-only match (`stylesFor` in photo.ts) is left for
comparison. Next idea: blending two styles (interleaved sections first). **Tried on the author's 47 photos (1 Dec, unlabelled by them; private/photos, the page private/photos/scenes.html):**
by Claude's own eye, 30 of 47 landed on an acceptable look at first. Changed for real photos: warmth judged on the coloured part (a lit pumpkin
in the dark is warm), greens and pastels by real foliage and snow, and a new measure, many colours in small patches (`confetti`, for
crowds and markets). Now 31 of 47 by the same judgement. Still wrong: crowded beaches (Noir or Wide open, not Carnival), green hills
read as Golden hour, white-sky town squares as Wide open, white water as Noir. Then the author's corrections (1 Dec): sand is "sandy", leaning to Bossa nova ("summer rather than earth and celtic"), a new
look, Sandy; Misty leads to Swing crooner instead of Britpop, Industrial to Britpop; Celtic air is green; no Country in Golden hour; dim
photos' greens counted against their light ("unexposed"); and "too noisy and chaotic to be crooner. Chaotic moves towards Wall of Sound,
Metal": a new look, Commotion (the demonstration lands there). Noir now needs real blacks (shadow). Eighteen looks. By Claude's eye the looks
are still right for only about 28 of 47 (29 for the version before, by the same corrected expectations); tuning one look at a time goes
round in circles, and looks learned from the 47 photos did worse (20 of 47, each left out in turn). Second round of the author's corrections (1 Dec): Reggae for calmer scenes, Ska for noisy ones (a picture's chaos, busy and
many small colours, against each style's liveliness, `CHAOS`); Euro-disco pop for vivid night scenes, not Pastel; electronic for brighter
colours (Nu-disco leads Bright day), chanson and Soul ballad for Pastel; dim, soft photos drift to Industrial (Misty needs light), which
leads with Britpop; no Metal with Wide open (`avoid`); Celtic air leads the greens and Reggae left them; Swing crooner less (was 15 of 141
suggestions over the photos, now 6), Ska less (1). A look's own order of styles now counts for more than the rhythm. Still: every Wide open
photo gets Deep house and Drum & bass. Then (1 Dec, "see what fixing the matching in steps does"): the look decided in steps (`stepLook`): a clear kind of scene
first (teal and orange, a crowd of colours, a commotion, a beach: sand by sea or sky, mostly green, neon, a big sky or sea), then dark, then
warm stone and glow, then muted (Noir with deep shadows, Misty pale and soft, Scandi pale, else Industrial) or colourful; the page says why
("chosen as sand by sea or sky"). By Claude's own expectations 37 of 47 (about 28 by the all-at-once match), but the thresholds were set
looking at the same photos, so it will do less well on new ones. Nu-disco lower in Bright day (it had been "everywhere"); no Britpop, Metal
or Grunge with sand in the picture. Still off: the canoeist (Noir), a crowded beach whose sand isn't seen (Commotion), the fireworks
(Industrial). A bright red or orange accent (a small, strongly coloured warm patch: the canoeist's helmet, Collioure's roofs; the author:
"lifts them out towards things like funk") puts a funk-family style second in a calm or muted scene (`accent`, `FUNKY`).

**Listened to (1 Dec, late): the change between styles doesn't work yet.** The author: "too big a change in tempo and sound - it's OK as a
transition between tracks on the drive, but mid song it snatches at the ear too much… my impression is that it isn't quite working as an
idea, and the transitions don't hit the spot… just focusing on the music with the transitions to start with… I'm not sure if we have
enough nuance in the reading of the pictures to tune it to a style - the human eye is much more sensitive." So: four ways for the guest to
take over (`GuestMode` in guest.ts: the whole band at once; handed over in turn, drums first, the bass a bar later, the chords a bar after,
the host's drums back for the bar before the chorus; the guest's groove on the host's instruments; the guest's drums alone), and a blind
page to hear them, **`/lab/two-styles.html`** (six pairs from the photos, A to D hidden, levelled to −16 LUFS, about 45 s across a verse
into the chorus and back; `check:two-styles` 3). Also from the listen: the guest's lead no longer a learned instrument (Collioure's "the
cello model must be loaded" error: the guest never plays the tune); no added roughness from a picture outside the guitar bands, bright
pictures cleaner (`steerFor`: "exclude extra fuzz except for the guitar bands - keep the sound fresh"); tempo from the picture's noise
(busyness), not its uprights (the two Bright day photos now 0.24 and 0.51 of the range); Golden hour leads with Bossa nova and Funky
soul, Soul ballad last ("a bit melancholy"). Action in the middle (the canoeist) was tried and taken out: most photos have a busier
middle, so busyness couldn't tell action from an ordinary subject. **Next: the author's answers on the page decide the way; the picture
reading is paused** ("a useful pause point on the photos"). First listen, part way through the page: "generally it is smoother. Britpop C
snags, A&B are equally good. Looks like this is going in a good direction"; from the photo page, Reggae to Boom-bap "definitely smoother
now and a nice transition", lo-fi hip-hop to G-Funk too, Britpop to Minimal "OK". **The page finished (two-styles-v1.json): the guest's groove on the host's instruments was smooth in every pair rated and best in three of six, so picture tracks now take over that way** (`way=groove`; the whole band at once was noticeable in five of six). "In general all fairly good"; Reggae to Boom-bap "noticeable but not too bad". The page now counts Best as rated (it held the author at a pair). **Round two** (`two-styles-v2`, the same six pairs, new songs): the groove against the groove on the guest's own kit (`kit`), with
its drums and bass (`rhythm`), and with its instruments arriving in turn over it (`arrive`: its kit from the second bar, bass the third,
the rest the fourth, the host's drums back for the bar before the chorus); in those the host's swing throughout. *Not heard.* **Style
fusion, by link** (`?fusion=1`; the author: "a 'Style fusion' addition to surprise me where it picks two styles and melds them"): with
Surprise me on, each track takes a partner that can take turns with it (in four, tempos meeting: most styles have 11 to 36, Liquid drum
and bass one, Irish jig, Chanson and Soul ballad none), picked from taste and playlist as a surprise is; its groove in the verses. Said
when it starts ("Fused with …"); no control on the board until shown. `check:photo` 7. *Not heard.* Track to track with the groove: not
yet tried. **Round two heard:** the groove on the guest's own kit best in three of six and never snatching, so it is now the way (`FUSION_WAY =
'kit'`); Wall of Sound + Deep house noticeable in every way (its own stop before the chorus, "a pause point which catches my ear"), Bossa
nova + Deep house "the rhythm change is noticeable - probably OK, but not smooth feeling".

**Fusion by beat, and a lead-out on the drive (1 Dec, late).** Each style's beat measured (`src/compose/beats.ts`: where its drums fall by
sixteenths, kick, backbeat, top and the rest, over three pieces; kept as a table, `npm run measure:beats`, a test fails while it is stale).
Fusion's partner most often from the nearest third by beat (Deep house's nearest the four-on-the-floor styles, Britpop's British beat and
Grunge, Bossa nova's Afro house, Deep house fourth), any partner by a share of 0.25 scaled by Variation; said when it is "a beat further".
**Lead-out** (`?leadout=1`, with `?fusion=1` or alone): on the drive, where the two can take turns, the old track takes the next one's
groove on its own instruments for a phrase (`guestFrom`, at its own tempo, in whatever section, its tune unchanged); then the eight-bar
blend, the old drums stepping out and the new coming in whole (no low cut) playing the groove just heard; bass and chords swap halfway as
before. Styles with the same beat (Deep house to Euro pop) write the same drums, so there it changes little. *Neither heard.* tests 2838,
check:photo 9, check:browser 89, check:ahead 8.

**A track from a picture (1 Dec, evening).** The photo page's "A track for this picture" plays the first style at the picture's pace (where
in the style's own tempo range: `tempoAt`), its looseness as the Variation dial, its grain on the noise map (twelve columns read left to
right across about two and a half minutes, busier looser: `grain`, `setGrain` in noisemap.ts), and, where the picture clearly has two
looks (a middle of its own on a uniform surround, or a second look filling three ninths), **a second style taking the verses**
(`src/compose/guest.ts`): the host keeps the key, the tempo (where both styles' ranges meet), the chords, the form, the tune and the chorus;
outside the chorus the guest's band (drums, bass, rhythm, texture, accents) plays on its own instruments, a second session beside the
host's (live, rendered ahead and exported). Only styles in four whose tempos meet (1,022 pairs, all compose). All of it is in the piece's
steering, so a saved piece keeps it; pieces without a picture compose exactly as before (no snapshot changed). For the author's photos, 14
of 47 get a guest. The app reads it from the link (`?tempo=&loose=&grain=&with=`) for the first track in that style. Checked: `guest.test.ts`
(the tune the host's note for note, the chorus the host's band, each note to its band's instruments), check:photo 6 (live and rendered
ahead, the guest's band recorded), check:export 13 (the guest on its own instruments in the stems; that check's measure is weak, as the
tempo also changes), check:browser 89, check:ahead 8, check:projects 36, tests 2833. **Not heard.** Next: listen to some of the pairs; then
interpolating by part, and the picture read as a score.

**Two small things first (1 Dec).** After a listen that "felt good": Surprise me had been off on the phone. Choosing a style had turned it off
and remembered that for later visits; now a chosen style turns it off for the visit only, and only turning Surprise me off itself is remembered
(`kumobeat.surpriseOff`; the old key is cleared, so the phone starts with it on). And **Playing around**, a tickbox at the top of Advanced:
while it is ticked nothing is learnt (responses, stars, thumbs, Change it, rejections, the balance and the dials left at a track's end;
`src/app/learning.ts`, checked by `respond`, `withdraw`, `reject`, `unreject`, `learnMix`, `learnDials`). What was learnt before still counts;
kept and saved pieces are still kept. It lasts for the tab (a reload carries on; a new visit learns again), shows above What Kumobeat has
learned, and is in Copy settings. Things only for the visit (a style skipped by Change it greyed on the road) still happen. `learning.test.ts`,
check:mix 23, check:browser 89, tests 2821. **Next: the sensors, starting with the photo** (the author: "I need to start with Photo reading first").

**The Variation dial reaches the songs (30 Nov, later; the author: "Make Variation reach the song variety too").** It had only set how loose the
playing is (each player's touch); the song variety came by fixed shares. Now each piece takes its adventure from the dial as it starts
(`Journey.adventure`, `PlanOptions.adventure`, `shareAt` in families/verse.ts): every device's share scaled, the usual 0.7 exactly as before
(no snapshot changed), none at 0, up to 60% more at 1, never above nine pieces in ten. Over 328 pieces, hook first 0 / 104 / 149 at 0, 0.7
and 1; the verse's own tune 0 / 120 / 152; a pre-chorus 0 / 41 / 67 (`adventure.test.ts`). A turn mid-track changes the playing from the next
bar and the songs from the next track; learned per style as the dial is. Saved pieces keep their notes (the adventure is in their recipe's
key; pieces saved before, the usual). `check:mix` 21: the next track composed at the learned 0.45. Three checks taught on the way: `check:projects` compares Carry on with what was playing when
the page closed (an export while playing can outlast the track: the cause of its earlier one-off failures); `check:browser` reads the style's
own singer for "Vocal", and accepts a bass with only the one way (the waltz's).

**Working with the phone (30 Nov).** `npm run phone` builds and serves the app over https to the home network (it prints the address; here
https://<this computer's address>:4173/kumobeat/). The phone accepts the certificate once (`private/cert/`, made for this computer's address; a new
address needs a new one: openssl with subjectAltName IP). `?perf` shows the speed meter, whose **Send to this computer** lands in
`private/perf/`; `?measure` renders five styles part by part and sends that. Stop the server when done (it isn't left running between
sessions). No email on the author's phone: this is the way reports come back.

*Heard (27 Nov, a longer listen):* "Sounds good. I like being able to drive." Then:
- **Stuck in Dance, styles repeating.** Measured for a dance-leaning taste and the author's playlist: 72% Dance, the next track in the same
  group 53%, runs of up to fifteen. Now (`propose.ts`): the group just heard held back (the last three tracks, `GROUP_RECENT`), the taste's
  pull gentler, styles remembered for eight tracks: 39% Dance (9 of 34 styles on the playlist), the same group next 11%, the longest run 4,
  a style back within six 7%. And after three tracks of one group, Change it says "enough of this for now" and holds nothing against
  the style (the author: it "makes me want to switch, without it necessarily meaning I don't like it").
- **The lead kept for the next track.** A Fix box by the lead's name on the road: unticked, a lead (or singer) turned to plays this track
  and the next starts on Auto; ticked, kept, between visits too. Vocal says just "Vocal" for the style's own singer, its name only when the
  listener has chosen another.
- **Range is "Lead range".**
- **Trying things isn't disliking.** A lead turned away from and back within a minute takes its rejection back; a style skipped with Change
  it and chosen again within ten minutes takes its rejection and skip back (`withdraw` in store.ts).
- Copy settings from the session (afro-house, disco and swing crooner turned down while stuck in Dance; the taste leaning to dance
  styles): the first real use of it.

*Heard (30 Nov, a longer listen; "I like the variety more than the simpler hooks"):*
- **Hook first by default**: about 65% of pieces (was 40%) in the 22 styles with the verse; the rest chords first, simpler.
- **The catch on a repeated note** ("da-da-da-di-DA often repeats the end note for the DA… starts to grate through repetition"): a phrase
  ended so in 42-73% of pieces by group; now the note before steps into it, a chord tone on the beat, one piece in ten keeps it: 3-21%.
- **French chanson's vocal**: no rasp ("too much fuzz on vocal"; a little suits the guitar bands best).
- Found on the way: a hook written first hadn't Motown's cry (now it has); a guitar's single held note (French chanson's pompe) didn't give
  way to the tune (now it ends where the rub would begin); where a chorus must open on the home chord (Britpop, Euro-disco), the line
  written first now starts on that chord's notes (Britpop's main notes on the chords 65% to 95%). `check:projects` "a first chapter's notes
  as saved" failed a second time (26 and 30 Nov) and passed twice after: it plays a different piece each run; it now says where any
  difference is. Still to find.
- Android, a longer run: the first song fine, the change between tracks ran out of power. The next chapter of work, together: the phone
  (measure with `?perf`, Lite there, the next track's sound built bit by bit, pre-rendered tracks if need be), the photo to music, and the
  sensing app ideas (an app that can feel and listen).
- **Built after it (30 Nov; none heard), each by the piece** (`shapeForm`, `preChords`, `developOf` in plan.ts; `bassMoves`, `leanGivesWay`
  in compose.ts; the pre-chorus and the development in `hook()`), measured over 528 pieces (`shape.test.ts`):
  - **A pre-chorus** in some pieces of the styles that sing their verses (not the dance styles): four bars before each chorus that follows
    a verse, chords climbing to the chorus's V (IV-V, ii-IV-V, vi-IV-V; in minor iv-V, VI-VII-V), the call's opening figure a step higher
    each bar, the energy rising: 13% of all pieces. Dropped before the first chorus if it would push it past 38 s.
  - **Watermarks:** a one-bar tag after the first chorus (a section of odd length: 23% of pieces, was none); some pieces end on their last
    chorus (an outro 78%, was 93%); a loop of four starting halfway round (the first chord home 71%, was 88%); the bass on the chord's third or
    fifth on some chord changes, clear of everything sounding (the root on the one 84% of bars, was nearly all).
  - **The darker verse** in half time and sung closer, in about half the pieces where the verse takes its darker mode (44 of 528).
  - **The theme developed, as a classical theme is** (the author: "bringing more of that theme complexity into some of the more basic
    styles"): in 29% of pieces, the answer turned upside down in a middle chorus, the last chorus's last phrase in long notes, a leaning
    note (an appoggiatura) into each cadence after the first statement (77 pieces). Not the anthems and the machines.
  - Found and fixed on the way: a leaning note chopped by a later chorus's re-rhythming was left off its chord (left whole now); the bass
    gives way to a leaning note (not the tune to the bass: a new take of the bass had changed the tune); a long note held past its phrase hung
    into the next section (a backing note of negative length); the old rule moving a phrase's first note an octave nearer made an octave leap
    inside the phrase (the whole phrase moves now where it fits); an eight-bar hook's raised third phrase stays at its own height where it
    would leap; the pre-chorus's chords aren't varied on repeats; the mixer's ducking, refused by Firefox while a curve ran (`check:lid` now
    and then), skips that duck instead of throwing. Checks taught the appoggiatura (voice 'lean'), a one-bar tag, a developed theme's call.

*Heard (30 Nov, the long session; the author: "I didn't notice any issues when listening so I think this is all integrated well"):* 25 Nov's
changes, the choir in parts, the jig, the timpani and side drum, the fills and lead-ins: ticked off as heard and fine.

*Held back (30 Nov, the author):* the consonants from the 16 recorded syllables and the second guitar round ("overtaken by progress in
general"); the critic's blind test.

*From the phone to this computer (30 Nov):* `npm run phone` builds and serves the app to the home network over https (e.g.
https://<this computer's address>:4173/kumobeat/?perf), with a certificate made for this computer in `private/cert/` (ignored by git; the phone accepts
it once). Firefox allows the audio worklets only on a secure page ("e.audioWorklet is undefined" over plain http), as it will the sensors.
The speed meter's **Send to this computer** posts its report to `private/perf/` (ignored by git). A new address for this computer needs a
new certificate (openssl, subjectAltName IP).

*The phone, measured (30 Nov):* the author's phone (Android 13, 8 cores, Firefox 160, Lite chosen) glitched mid-track and at the change.
`?perf`: one late note in 4,206, main-thread stalls to 0.31 s, building the next track's sound 150-231 ms, 0.2 s of output latency. `?measure`
(`src/app/measure.ts`: a chorus of five styles rendered offline, whole, idle and part by part): 8-31% of real time, no part heavy. So the
sound was never too much for the phone: playing live was the trouble (notes handed over a quarter second ahead from a main thread that
paused for longer; a phone's audio thread with little room for a busy moment).

**Rendering ahead on phones and tablets (30 Nov; `src/engine/ahead.ts`; the author: "Build it, and specifically for phones and tablets").**
The player schedules 4.5 s ahead of what is heard (`LivePlayer.renderAhead`; what is heard, the road and the timeline, as ever), its sessions
record (`Recorded`), and every 2 s of music is rendered offline with a 2 s run-in (reverb and held notes already sounding) and played as
finished audio through the player's own bus (fades, blends and pause as before), cross-faded over 30 ms. On for phones and tablets
(`handheld()`), `?ahead=1` or `?ahead=0` to choose; the speed meter reports the chunks. `check:ahead` (8): heard 6.3 s after Play, 19 chunks at
234 ms each (worst 383), the nearest 2.2 s before needed, none late or skipped, no gap within a track, pause, Stop silent at once. The
plucks are decoded once and shared.
On the phone (first try, 30 Nov): the audio thread fell behind 7 s in 3.3 min (was 59), 0.66 s lost (was 7.7); but a chunk of 2 s (with 2 of
run-in) took 1.3 s to render, 5 at worst, and 19 of 85 were late, one skipped (the screen going off among them). So: chunks of 4 s (the
first of a session 1, then 2, so it starts soon), a run-in of 1.5, and a lead that grows from 3.5 s at Play to 8 s (`AHEAD`, `AHEAD_START`,
`AHEAD_GROWS`): dials and changes land about 8 s later on a phone. And played as media (`asMedia` in main.ts: through an audio element, the
lock screen's play, pause and next track; `?media=0` to leave it out), with the screen kept awake while playing (the author: turning the
screen off "also turns off music"; whether a battery saver still stops it is the phone's). `check:ahead` 8: 11 chunks, none late, the
nearest 1.7 s before needed.
On the phone (second try, 30 Nov): "all working fine now": 55 chunks, none late or skipped, 0.74 s to render one (3.3 at worst), the nearest
0.78 s before needed. No controls on the lock screen: Firefox shows them for media files, not for a stream made live; left.

*Next chapter: the phone, the photo, sensing* (the author: they "will all need to be mobile based"). Starts with the phone's `?perf`
through a change of track. Waiting for the author: that report; then the dials under a thumb and full screen on a phone, and an export
opened in music software.

*Offered, next:* the other watermarks measured (the bass on the root on the one; even-length sections, the Bacharach idea; the outro and
the first chord home) by shares; a climbing pre-chorus; the verse's view in the arrangement too (half time, a closer voice).

*Offered, not yet agreed:* the essence arc (find each piece's strongest part, open on it, build, strip back to two, home) and
rewriting the weak part by takes, in funk, house and Motown first; triplets in more styles; the quiet leads up (24 Nov, under the
whole: dance anthem 15 dB, trap 17 or more, the measurement's floor; reggae, reggaeton and disco 14, grunge and Afro house 13.5, ska 13;
most others 5-10; reggaeton's starting place 15 on 25 Nov, before it was made faster).

*Held or parked (25 Nov):* new styles (a Bacharach-spirited one is thought through: baion, pushed and triplet leads, odd phrases, then a
bar of another length); the slip road (21) and the driving controls (26); a dial for the answers (automatic first).

*Left on the plan for Phase 1:* acceptance (17), with the author and then other people; the photo's scales on real photos (34); the dial's
search tried (27).

*Waiting on the words in the blind test, not built:* words in the moment (Ugh, Cheesy, Dull) that mark and don't change the music.

*Lite, left as it is (26 Nov, the author: "better, but still glitched at moments, particularly during transitions. We may need to leave low
power 'as is' instead of chasing more").* The laptop's `?perf` for the 25 Nov build (2.9 minutes, 2 cores, Lite, bars): 7.0 s behind in all
(was 22.8 s in 96 s), the worst stall 0.45 s (was 6.2 s), 12 late notes of 4,182. Left: a new track's sound built in one go (222-276 ms,
the likely glitch at a change), and drawing at 92 ms a second (seven loops at 6 a second each, 2.1 ms a frame). Pre-rendering would be the
next step if ever wanted.

*Next, with an ear:* the organic leads' realism, still the hardest (country "plasticky" and jazz "electronic" have had a first fix);
a higher range for Euro-disco if its lift feels flat; a choir in six-eight (the soul ballad); Lite, by the laptop's numbers
(pre-rendering if it is still too slow).

*Heard and liked (25 Nov):* a Nocturne (Firefox on the Android phone plays now; metal's lead was asked up 3 dB, done); the triplets; grunge with grit on the lead and the low vocal.

*Known and left:* single bars of chords borrowed from outside the key (`surprises`), kept when key changes were banned;
on a machine busy with other work the audio can still drop out (34 s in 90 minutes of soak while tests ran; none when
quiet).

**The listener's ear (25 Nov, evening).** The author: "easier to listen than needing to drive"; "down-mark a part but let it play".
Judging parted from changing: stars on the Tracks list (`rate`; the last say counts; `signal` in taste.ts), a track heard
through noted if somebody was there in the last twenty minutes (`heardThrough`; a little, and never counted as evidence), a thumb
down by each Change (`thumbDown`: the rejection model, the piece held as it is), a track gone by kept from its autosave
(`Track.saved`). Found by its check: a saved piece chose its lead afresh, so after a rejection could save another
(`Segment.sound`). Agreed, not built: the words in the moment (Ugh, Cheesy, Dull), waiting for what the blind test's tags show.

**The verse, a tune of its own; the song's two views (26 Nov; trial in Motown, Euro pop and British beat; not yet heard).** The author:
"bands will write a hook or theme and then construct the song around that idea… they might run a verse as something mournful in a slightly
different mode - blending the two ideas together to a unified piece." Found: one hook a piece, written over the style's stock chords; a
verse played only its first half, softer; four styles had a verse in another colour, all on the same notes. Built (`ownVerse` in a recipe;
`planVerse` in players.ts; the view in plan.ts; `reprise` in arrange.ts):
- The verse's own tune, written after the hook as its opposite. Over 40 pieces a style: 5.4-6.1 semitones lower on average (level with it
  in 2-8 pieces, where the hook already sits at the bottom of the range, which the verse keeps to), half the span (4.5-5.2 against 6.8-8.8),
  45-47% of its notes repeated (17-39% in the hooks); open at its end (never home; on the chorus's V where the verse has its own mode).
- In about half the pieces, the verse in another mode on the same home note (mixolydian to dorian or aeolian; aeolian to phrygian), its
  chords that mode's, turning home on the chorus's V. Never the chorus moved up (the author: the cheesy kind is "the same song, but you just
  kick it up a key… a classic time filler"; a mode change in the verse is allowed, to be heard).
- The verse's tune back under the last chorus, sung by the group, behind the hook, never rubbing against it (all 40 pieces in each).
Blind, eight pairs (26 Nov): the new chosen in six (four of five in another mode), mostly "slightly"; A chosen seven times of eight, so
proof of nothing. The author: "I think I like the variation, but I get caught listening to the verse, not the transition", and then "I want
the variation included. Where this actually becomes noticeable is on a long session of listening across multiple songs - my ear catches the
'same-iness' over time… being in one mode all the time is fine for one-offs… but it leads to a hidden watermark in the music that you start
to notice - which would then suggest sometimes yes, sometimes no is the better answer."
**So, in 22 styles** (every 4/4 style whose verse has the tune, but the anthem; `VERSE` in families/verse.ts): its own tune in about 70% of
pieces, another mode in about 40% (not where a style's verse has its own colour already: Euro-disco, Britpop, Classic chanson), back under
the last chorus in about 60% of those with the tune. Over 440 pieces: own tune 68%, other mode 34%; the verse 5.8 semitones lower on average
(2 or more in 259 of 297), its span 4.5 against the hook's 8.1; back under the last chorus in 171 of 297. Found on the way and fixed: a
verse's notes between the beats rubbed against walking basses (bossa, café jazz), so it gives way to the bass now (`verseGivesWay`); the
other mode's chords had lost the flat-ninth guard; the turn home is a plain V7.
Next: chords chosen for the hook; a climbing pre-chorus.

**Hidden watermarks, measured (26 Nov; `docs/feasibility/watermarks.md`).** 528 pieces, twelve of each style. Nearly always: a two-bar
intro (89%; an intro 100%); even-length sections (100%); the hook a four-bar call and answer (92%); the bass on the root on the one (the
median piece 100%); an outro (93%); the first chord home (88%). Varied enough: forms (290 in 528), tempo, mode, length, phrase entries,
signature moments, silences, fills. The author chose the intro and the hook (26 Nov), now by the piece:
- **The intro** (plan.ts): the style's shortest in about 45%, four bars in 25%, eight in 15%, straight in (an intro of no bars) in 15%,
  never straight in for the dance styles (made for mixing) or where what comes first is instrumental; a long intro is shortened if
  it would push the full hook past about 35 s. Over 528 pieces: two bars 264, four 150, eight 60, straight in 54. Found by the app
  check: a saved piece with an intro of no bars was refused as damaged; it is accepted now (only for an intro).
- **The hook's shape** (players.ts, `hookShape`): eight bars in about 35% of pieces, A A B A, the third phrase the same rhythm a third
  higher (2.9 semitones on average); four-bar call and answer in 60% (was 92%), eight bars in 40%.
- The full hook within 40 s in 527 of 528 (country with two verses first, 43 s, as before).
**Hook first, chords after (26 Nov; the author: "keep it as a variation option"; `src/compose/hookfirst.ts`; not yet heard).** In about
40% of pieces in Motown, British beat and country (`hookFirst` in a recipe), the hook's line is written with no chords under it, shaped as
a tune and implying a chord in each bar (its main notes a third, fifth or sixth apart), then a chord a bar is found for it from the style's
own chords, moving as its progressions move (a best path, seeded a little). Over 40 pieces a style: 13-17 hook-first; every one a different
progression (12-17); its main notes already chord tones in 91-100%; 85-91% of the line heard as written; the first chord home in about
half (chords first: 88%). The rest choose chords first, as before. Another take of the tune writes a new one over the chords found.
**Hook games (26 Nov; the author: hook-first pieces "very much on the beat… the hook can do a bit more… borrow for something more classical
or with triplets or other hook games").** A hook written first takes a game for its rhythm in about 75% (dotted, the Scotch snap, over the bar
line, after the one, three against two, a turn; or triplets), and a third of its lines are sequences (a figure, then again a step lower or
higher). Plain 8ths, quarters and halves on the grid: Motown 58% of its notes to 40%, British beat 54% to 49%, country 85% to 44%; triplets
18-36% of notes (were 0-11%). A later chorus no longer re-rhythms a line in triplets or a hook written first (a hemiola chopped into repeats
was no longer three against two): eight other styles' triplet pieces change with it.
**Spread (26 Nov, after round two: "the off-the-beat feel").** Hook first in about 40% of pieces in every style with the verse (22;
`HOOK_FIRST`, `hookFirstShare`); a hook over chords chosen first plays a game in about 15% in every style but the anthems and machines
(`HOOK_GAMES`, its own stream); the games wider and triplets a third of them, not over half (pushes, three-three-two, every note on the
'and', a push into each bar; the style's own rhythms too). In call-and-response styles a game's line is done by the third beat, leaving room
for the answer. A game's short notes are never dropped in performance, and a later chorus keeps its rhythm (scat asked for by the listener
still re-rhythms a line not in triplets). Over 528 pieces: hook first 91 (was 9); notes plain on the grid 53% (60%), in triplets 16% (6%).
Hook-first progressions: different in nearly every piece, main notes chord tones 81-100% (Euro-disco and Britpop lowest: their chorus
must open on the home chord). Found and fixed on the way: the bass now gives way to a verse's tune, not the tune to the bass (another take
of the bass had changed the tune); a note left out in performance can't be slid from; a detour or later time round that changes the chords on
purpose keeps them (`newChords`); the blind page's chords-first version is chords first. Checks corrected: catches counts the keys only;
the travel check ignores a whole-phrase octave shift and hook-first pieces; scat's ghosts over eight pieces. One `check:projects` run failed
"a first chapter's notes as saved" and passed when run again: watch for it.

**Copy settings (25 Nov, late; Advanced, at the bottom).** `src/app/settings-report.ts`: what was learned by style, turned down, starred and set,
and the build's commit, as text to paste to somebody; shown as well as copied, nothing sent, no kept pieces' names. **A licence** is being
thought about (open source, acknowledged, changes open too); nothing decided. The drum kit is CC BY-SA 3.0, the piano CC BY 3.0, the rest
CC0 or Iowa's "without restrictions". (26 Nov, the author: songs containing the share-alike kit must use its licence, or those
sounds be replaced: said on the credits page, in CREDITS.md and in the Export window. The credits page had said the opposite.)

**Answers (25 Nov, late; the author: "in call and response they should have similar volume levels").** An answer nobody sings over carries
`front` (arrange.ts), and its part's own fader rides up for it (`bringUp` in session.ts; 6 dB for the singers, 8 for the horns, only while it
lasts; saved with a piece): one piece a style, eleven styles: the singers level to 5 dB under the lead
in ten (Afro house 7), the horns level to 7 under. (Before, by another method and on other pieces: Motown's singers 8 under, soul 12,
the crooner 18, Euro pop 21; the horns weren't measured.) A dial for them by the
Lead's on the road was "in the wrong place and looks wrong": taken off, automatic first. (`answers` in Trims is there, unshown.)

**How a phrase comes in (25 Nov, the author: "always the same start point - Bom-da-di-da-da-da").** Measured: 74% of tunes start on
the one, 98% of phrases where the one before did. Now (`entryOf` in players.ts) some are held off and picked up late, some led into
from the bar before: the piece's own plan, after the first statement, home in the last chorus; not the anthems or the machines. The castle
and the backroad lose their drive (fuzz heard "towards the castle"). Café jazz's answers up.

**A style's balance, learned (25 Nov, the author: "mark that change for the style, but then put the changes back to zero for the
next track").** `src/app/mix.ts`: where the volume dials were left when a track ended moves its style's own mix 60% of the way; the dials
start the next at the middle, at what has been learned (`rollMix`, by the run heard; the next track's sound is made with its
own). Up to +11 (was 6). Said under What Kumobeat has learned; Forget it clears it. A kept piece comes back at the balance it
was kept with. The tempo, variation and range are learned and go back too (`rollDials`, when the next track is prepared); Auto on
the range, pressed where it starts, lets what was learned go. A style chosen as a track was on its way was lost; it is the next now.

**Heard (25 Nov, later):** "too much fuzz" (perhaps one funky soul; the rasp left for review), and 'pschtt' and 'shhh' "a bit
harsh": linked. The rasp lifted the breath and consonants and fizzed above 4.5 kHz: its top taken off (3.6 kHz, 9 dB less), set level with the
clean voice; the hisses and breaths eased 1.6-2 dB; the backing singers leave their s's out. Reggaeton to about 120 (117-123; was 96-104).
Pause (`hold` in main.ts): the audio clock stands still; a blend's old track is ended by that clock, not the wall's.

**Backing, grit, Anthem (25 Nov, evening; heard, see above).** Backing singers come forward where nobody sings over them (Motown's answers 8 dB
under the lead, were 14), most in the last chorus, and sit 7.5 dB under the lead, not 9. A singer's own rasp on the notes they
push, whatever the amps do (`Palette.voiceGrit`: funky soul, funk, British beat, anthem, ska, French chanson, soul
ballad, Motown, country), after grunge's low voice "pretty cool". Anthem always its own rhythms (a quarter of its pieces had the
common cells, lilting three-three-twos among them).

**The hit factory, looked at again (25 Nov).** The critic (step 12) had kept triplets from being heard (Motown 12% composed, 2%
played): fixed (`critic.test.ts`). Measured: it marks faults, not hooks ("singable" full marks in 94%, "nothing jarring" 99%);
it checks few of the plan's hit rules; nothing is rewritten; it has never been set against an ear. The blind test is ready:
`lab/critic-listen.html` (20 pairs, best against worst of six, same lead and loudness; `check:critic-listen`), saved to
`docs/feasibility/listening/critic-listen.json` with every measure, so a better one can be fitted. Arrangements grow (5.6
layers to 9.3; the fullest section late in 80%) but the strip-back is a formula: nothing asks which part is strongest. Offered: the
essence arc (score each part alone, open on the strongest, build, strip to two, home), rewriting the weak part by takes and
locks, pauses and locks as signals; in funk, house and Motown first. Next: the author's ear on the pairs.

**The tune's own rhythms (25 Nov, evening; `src/compose/feels.ts`; heard that evening: "the
triplets are adding more interest").** The author: "a lot of our leads are on the
beat", and metal's lead "has a tendency to plod on 4/4". Measured: nearly every style drew its tune from the same cells, half
its notes on the beat, nine in ten on plain 8ths, no triplets; reggaeton's lead had deep house's rhythm. Now a share of each
style's pieces draws on its own: tresillo and dembow (reggaeton), claves (bossa), bells and threes (Afro house,
amapiano), two-step's skip, broken beats (drum & bass), triplet flow (trap), funk 16ths, pushes (soul, pop, Motown),
off-beats (ska, reggae), Charleston and quarter triplets (café jazz), laid-back and triplets (hip-hop, lo-fi). Anthem, dance
anthem, country, the folk and classical styles as they were. Metal: gallops, triplets, threes, runs in sextuplets and 32nds (7.7
notes a bar, was 5.3), sung without its quick notes, its lead 3 dB up (`levels.hook` 7, `hookTrim` 3: the author's dial).
Chord parts (`FIGURES` in players.ts): held, off-beat, tresillo, pulse and the dance pads have three to five ways each; the soul
ballad's roll four. A tune note held over the bar line is heard by what plays under it (`carried`).
Saved pieces keep the notes they had.

**Soaked (25 Nov, `ad06f89`):** 18 minutes full (drive, set, album) and 10 in Lite as a two-core device, on this machine: no audio
lost, no late notes, no errors.

**Under the lid (25 Nov, steps 10 and 14).** `src/ui/stepgrid.ts` and the lanes in main.ts; `Run.barPlan` (pure) is what both the
playing and the grid read (`LivePlayer.look`). Takes: `TAKES` in plan.ts, `BarContext.pattern` (the seed a player's patterns
come from), `setMotif`. Found by it: a rhythm's Change promised another pattern but 33 of 44 styles drew their rhythm from the
piece's seed alone; now `newTake` tries takes until the notes differ, and says when there is only the one way (the count
of styles with another rhythm in one try: 24; 17 have only the one in eight tries on three seeds). Three-four and six-eight had no takes at all; they have.

**A photo to a style (25 Nov, step 34).** `src/app/photo.ts`, `lab/photo.html`: OKLab, five colours, six dimensions, three
styles with why; a style opens in the toy by `/?style=nocturne&mood=0.2`.

**The dial as a search (25 Nov, step 27).** `src/app/search.ts`, off until ticked (Advanced, "The dial searches"): judged
every 25 s while the dial speaks, a step of 0.06 to 0.2, a home for each style; steered by hand, that is home.

**Export (25 Nov, step 15).** `src/export/`: `render.ts` (a piece written out by `writeOut` in live.ts and rendered at 48 kHz
in one pass, the mix and the groups together: the session's `stems`, a `clean` Mixer each, whose buses don't squeeze or
saturate), `stems.ts` (each stem follows the mix's own gain, drums and music apart; what is left is the Glue stem, so the
five add up to the mix), the master's gain taken by all, `piece-midi.ts`, `zip.ts`, `export.worker.ts`. Targets: −14, −16,
−9, −23 LUFS, unmastered. Glue is 22 dB or more down in clean styles, about 12 in gritty ones (one fuzz on everything is
no group's own; one jig, one metal measured). At about 2–3 times real time here, more memory for stems (200 MB files).
In Lite the recordings are Lite's. Also: recorded MIDI in three-four and six-eight follows a changed tempo.

**Saved pieces (25 Nov, step 16; the author chose "recipe plus notes").** `src/compose/frozen.ts` (a chapter as its sketch,
tune, intent and notes, about 80 kB; thawed, a Composition again; the levers work on it while the composer still writes
the same sketch, otherwise its notes stay), `src/app/saved.ts` (the file, every note checked, a version and a place for
migrations), `src/app/pieces.ts` (IndexedDB; pieces kept before come across as recipes), `src/core/history.ts`,
`LivePlayer.capture`. The instruments chosen are kept, their sound and levels are the app's. Changing the words, the tune's
range or a part's take composes the piece afresh by its recipe; undone, the saved notes are back. (`src/core/project.ts` is
the plan's older, multi-track model: the app saves a piece, not that.)

**A newcomer's first three tracks are electronic** (25 Nov, the author): `src/app/newcomer.ts`: euro house, dance anthem,
nu-disco, Euro pop, deep house, Afro house, UK garage, drum & bass; a track counts after 30 s; anyone with a history here isn't a newcomer; a style
they choose themselves is theirs.

**`check:sketch` (25 Nov):** 47 of 48, all at −14 LUFS; lo-fi's kick 0.01 dB over full scale before mastering, once, now
1.5 dB down and passing.

**Slow devices (25 Nov).** The author's results for the 24 Nov build: Android Firefox said EncodingError ("invalid
content which cannot be decoded"); the laptop (2 cores, Lite) was worse: 49 s of 96 behind, 22.8 s lost, stalls to 6.2 s.
Found: a style asked for all its recordings to be decoded at once (up to 290) and kept them for good (nocturne 306 MB in
Lite, 460 in Full). Likely the cause of both, *not proven*: Firefox 161 on an Android emulator (2 GB) loaded them, with
Android closing other apps for memory; the site's files are right (411 fetched, byte for byte). Made:
- `src/sound/instruments/loading.ts`: two decoded at once in Lite (eight in Full); three tries, then left out, counted and
  said, and the music plays; a failed set is tried again (it had been kept as failed). Lite's *thrift*: the two middle
  strengths of a note, two takes of a drum, the first 5 s (3 for drums), one channel, five sets kept. Nocturne 58 MB.
  Mixes within 1.1 dB of before (`check:thrift`; single parts up to 4 dB: boom-bap's keys, bossa nova's kick).
- `src/app/slow.ts`: too slow a device (two cores or fewer; or, as it plays, 10 of 30 s behind and 1.5 s lost) is told, and
  the road put away for bars in the drive centre, drawn 6 times a second; Full by name keeps the road. Remembered in Lite
  until Sound quality is changed. `?cores=2` to see it.
- Drawing: dials, meters and Advanced written only when they change or show. Drawing 51–58 ms a second to 11–12.
- One core shared with three busy processes, one run each: nocturne 533 ms lost to 39, bossa nova 984 to 88; worst stall
  1.2–1.3 s to 0.2–0.3 (the pieces differed). *Not yet on the laptop.* If it is still not enough: pre-rendering.

**Built in the sixth session (24 Nov).** Heard: the rhythm guitar ("definitely better"), the interface as it went. Not
heard unless said:
- **The screen.** The playlist (`offPlaylist`), folding lists, ticks; Surprise me on from the start; the elements
  (`src/ui/elements.ts`); dials turned by going round them (`src/ui/turning.ts`, from the author's own dial code); two
  rows of four on dark grey, the volumes starting at each style's measured balance (`src/app/balance.ts`, `npm run
  measure:balance`, again when mixes change); pauses; singing under Variation; full screen tight in the middle, the top
  four where there is no room, the style by the timer.
- **Singing.** The lead's range (`src/compose/range.ts`, `leadRangeFor`, `singerFor`), for instruments too; the keys and
  pad making room under a lowered tune (`underTheTune`); singers at home in their own octave (`atHome`); the pair
  (`Duet`); oohs alone and scat; the label by what is heard. A tune's range and key are decided when its piece starts.
- **The choir in parts** (`src/compose/choir.ts`): eleven styles; none in the first chorus, the inner parts, then all.
- **Guitars.** The rhythm hand (`src/compose/hand.ts`) as an ornament over the plain strum, after the first blind round
  (plain chosen 9 of 12; `docs/feasibility/listening/guitar-listen.json`); the lead 'played' (`Touch` in `guitar.ts`):
  connected, lightly spoken, rakes and squeals placed by the song; a box and sympathetic strings on the wooden ones;
  pickups for country and jazz. LEADS sections 12 and 13.
- **The jig** reworked after "very boring and lacks liveliness": three gears, a moving bass, a lilt.
- **Key changes banned outright** (`keyFor`, `Journey.key`, `key.test.ts`): scenery and the mood dial had turned pieces
  major or minor.
- **Dependability.** Finished tracks' sounds let go of (each had run on for good); the 0:00 timer (a change marked in the
  last track's bars held the next one back); Lite always an album and 4–27% lighter (`check:lite-cost`); the next track's
  recordings fetched early; soaks on a quiet machine with no audio lost and no late notes. The timpani's note, the
  backing man's tuning, dub and the Wall of Sound placed by the piece's own bar; a chord struck twice after a pause.

**Built in the fifth session (23–24 Nov):**
- **Singers.** The low (male) singer (heard: "really improves the guitar bands"), each style its own (`LOW_SINGER`);
  human pitch; backing singers two different people; guitar bands harmonising in the choruses; metal's vocal rasp capped.
- **Styles.** Classical: Minimal and Nocturne (heard: "really like", especially with the Vocal lead), Crescendo (its tune
  passed between soloists; timpani and a side drum), furniture music. The chansons to Folk. Dance anthem; Anthem's
  Burundi toms; dub placed in reggae's dub section; the hiss down. Dropped: skiffle, pub folk.

**Done (24 Nov): the lead "Change" button as a five-way dial** (Style is now called Auto): the style's own choice, Piano,
Vocal, Guitar (electric or acoustic as the style suits), Random; each press of Change moves to the next, kept for the
pieces after (shown on the strip: "Lead: Piano"). And the vocal style (Syllables, Latin plain, Latin sung) on the front
page, under the lead strip.


**Fourth session (22 Nov): the lead sound is now the focus**, as a side project planned in [LEADS.md](LEADS.md)
(survey, sources, DDSP-lite harmonic-plus-noise models learned from recordings, the benches, Queen's echo, and the
order of work). Done:
- **The voice's words and consonants** (step 46): Latin sung as words; words Off, Latin plain or Latin sung in
  Advanced; consonants by class, at a singer's loudness, the breath of p, t, k. `lab/voices.html` (Latin words, the
  alphabet board); the author still hears the stops alike and the "s" not there yet.
- **The syllable bench**, `lab/syllables.html`: ours, the IPA chart's recording, and the author's own (record on the
  page, saved only in `private/voice/`). **Waiting for the author's recordings** (papa, baba, tata, dada, sasa,
  lala first), then measure and set the consonants from them.
- **Leads biased towards real use**: piano, sax, guitar, synth lead and horns offered where records use them; the
  mallets and plucks lead less (except where they are the style's own).
- **Learned instruments (DDSP-lite)**: clarinet, sax, flute, violin, trumpet, trombone, harmonica learned from the
  CC0 recordings; one continuous voice each (slurs are the pitch moving; learned, varied onsets). A/B them in
  `lab/learned.html`; in the music with Advanced, *Lead sound: Learned* (clarinet, sax, flute, violin, harmonica
  tunes). **Not yet heard by the author.**

- **Afternoon (22 Nov)**: the author recorded 16 syllables (all clean) and heard the learned instruments. Measured from
  the recordings: the mouth shuts for 110-130 ms before p, t, k and an s (ours ~45 ms), the s sits at 4-5 kHz and
  lasts ~190 ms (ours 7.2 kHz, 90 ms). **Made (evening)**: closures as long as the author's (0.9 of a 16th before
  p, t, k and a hiss, 0.7 before b, g, 0.3 before d; across bar lines the voice itself shuts the note before, ~115
  ms), the "s" at 4.8 kHz and 140 ms, "sh" with its 1-4 kHz, quieter b/d/g hum, less breath on p, k's burst at 3 kHz.
  **To hear**: Latin sung in `lab/voices.html`, the syllable bench.
- **Recorded instruments join their notes as players do** (step 3, evening): the sampler cuts the note before for a
  tongue, a bow change or a breath (sax, trumpet, trombone, violin, harmonica), so the real recorded attack is the
  pop; a slur (and clarinet and flute lines) is one breath, the new recording entering past its attack, crossfaded.
  Real references (Iowa; harmonica from Commons) in `lab/learned.html`. **To hear**: Recorded against Real.
- **Guitars** (LEADS.md section 10): picks vary; lead guitarists by style (blues, metal, country, slide, jazz, nylon,
  acoustic) with their bends, vibrato, double stops, hammer-ons; new tones twang, jazz, nylon, ukulele. **To hear**:
  `lab/guitar.html`, the "Lead:" takes. **Night (23 Nov)**: rhythm guitarists by style (country boom-chick and
  Travis picking, the reggae skank, banjo rolls, a ukulele, nylon and jangle arpeggios, metal's tight 8ths in Britpop
  and grunge), and the strings learned from Iowa's real classical guitar (each harmonic's decay and level; the
  electrics take its decays). **To hear**: `lab/guitar.html`, the "Rhythm:" takes and any acoustic or nylon take; the
  country, reggae, pub folk, chanson, British beat and Britpop styles.
- **The learned network** (LEADS.md section 9): six instruments learned from Iowa's real players by a small network
  (colour) and a table (the attack's loudness), with a held note's life. **To hear**: `lab/learned.html`, Learned
  (network). The build now serves from `/kumobeat/` (dobneyresearch.com/kumobeat), with `credits.html`. The learned instruments' second
  version (LEADS.md section 8) answers the first listen: the onsets' pop and breath, brightness, the hiss, each player's
  way of joining notes, the release. **To hear again.**

**To do after the lead work** (the author, 22 Nov: "I want to get this lead session to a good conclusion point before
coming back to styles and scenes"):
- **French chanson** needs work: ours is "grimey and loud". The classics are *La Mer* (Trenet) and *Non, je ne regrette
  rien* (Piaf): orchestral strings, a warm crooning or declaiming voice, rubato and drama, accordion and piano, not grit.
- **Reggae** needs work: it "relies on the bass a lot" (the bass carries the tune: big, round, melodic, the one drop
  and the skank around it).
- ~~Interface: "Change it" greys the style out~~ (done: greyed on the road for the visit, Surprise me passes it by,
  choosing it again un-greys it).
- **New styles: Anthem**, and **Skiffle** in the guitar bands group.
- **Rhythm guitar sounds**: improve them and widen the range.
- **Fire** should feel intense; it sometimes comes out earthy and grungy instead.
- **Lead choice still feels strange at times**, especially outside electronic music: metal's lead should be guitar.
  Metal's rhythm section is good and could feed back into the other guitar bands.
- **Build and drop**: occasionally off sounds close to the drop point.
- **Flaky browser checks**: "Drums: the other kit and a new take", "Tempo ▲ then back" and "Bass and Rhythm: new
  takes" fail now and then and pass on a re-run (timing in headless Firefox): make them robust.
- ~~Reggaeton faster~~ (done: 96-104 BPM). ~~Tempo resets with the style~~ (done: a tempo change belongs to the style
  playing; the next style starts at its own, and a visit starts at the style's own).
- **Sharing**: the build (`npm run build`, then `dist/`) is static files; it needs HTTPS hosting (audio worklets need a
  secure page) and, under a sub-path, Vite's `base` set. Before sharing: rebuild, check the sounds' credits page.
- **Remind me (later)**: work with **classical** music; then **producer styles** (a style in the spirit of a
  producer's sound and craft, not a genre).

Next: the author listens (learned against recorded; the rebalanced leads), records syllables; then the learned voice
(VocalSet, ask before the large download), the electric guitar, the Queen lessons, the rhythm section's variation.
The list below is the third session's and still stands.

Where the third session (20 Nov, evening and night) left off. The music stack is complete and was given a producer's
story; the interface became a drive centre with a dashboard. Nothing from this session has been heard by the author
except the early drive centre, the tracks and the mixer.

1. **Listen first**, in this order, and react (A/B where useful, or the tweakers' Change):
   - A run of tracks in Drive with Surprise me on: does each song now feel like a story (the close verse, the open
     chorus, the half-time turn, the biggest last chorus), or still one-dimensional after a couple of minutes?
   - The surprises in the harmony (café jazz, soul, bossa nova, Britpop, French chanson are the most adventurous).
   - The weave (backing singers in canon in a middle chorus) and the unison (the band on the tune at the very end).
   - The four new styles: French chanson, country, reggae, Britpop.
   - The voice personas: Britpop's and Euro pop's low verses, Euro pop's and chanson's half-spoken verses, the twin
     voice in bossa nova and Euro-disco pop.
   - The builds: the clap roll now rare (dance only), the band styles with their own builds (toms, a stomp, a sweep).
   - The dashboard (mix, tempo, love it ↔ change it) and full screen with the controls floating over the road.
2. **Re-run the 30-minute soak alone** (`npm run check:soak`, nothing else running): the last full run's set and album
   stretches lagged while unit tests loaded the machine (drive was clean); the album alone was clean earlier.
3. **Then, from the author's open threads** (DIRECTIONS 12 and 13):
   - the drive centre growing: driving controls on the road (accelerate, lanes, the radio, horn and lights), signposts
     you can take;
   - the photo to a style (step 34);
   - odd phrase lengths (Bacharach), a prepared modulation in a middle eight, the sameness measure steering the
     composer itself;
   - more styles if wanted: cabaret (Weill), art-rock (Roxy, Bowie), bossa pop (Mendes), Art of Noise's stabs;
   - the dial as a search (27), a slip road between pieces.
4. **The author's notes, 23 Nov (morning)**, the background list:
   - Drum and bass: a rogue squeaky, discordant note in the hook line, out of line with the sequence.
   - Surprise me: less likely to pick the same style again (unless Stay here is set, which plays it with variation).
   - The track's time countdown on the drive screen.
   - The "change it >>" button too wide for its block.
   - Reggae and ska: no electronic leads (horns are fine); both a little faster.
   - Metal: the lead busier (complex guitar runs).
   - **Hook roots too familiar** on repeated listening. Found: 3 tune rhythms (4 open) serve nearly every style; one
     score picks the best of 64 random walks, so the winner is nearly always a gentle arch; one register (D4-A5); one
     form (call, call, answer). Plan: a rhythm library by feel for each style; contour types (arch, fall, climb,
     pendulum, riff, line over a pedal) each with its own score; hooks built from a 3-4 note cell (repeated, sequenced,
     inverted); more forms (AABA, ABAC, the sentence); a pick among the top few; register per piece; a measure of
     distinct hooks per style over 200 seeds.
   - Classic chanson: added 23 Nov as its own style beside the gypsy-swing French chanson.
   - Next, from the author's ideas (23 Nov), in this order: dub as the first producer layer (Perry, Tubby: echo throws,
     dropouts, the bass up front), then the Wall of Sound (Spector) and Dilla's swing; the motif developed across
     chapters (Beethoven) and a Boléro build for long drives; Minimal (Einaudi, Glass) and Nocturne (Chopin) styles;
     opera's lessons for the voice (the singer's formant, vowels opened on high notes, the messa di voce swell) with
     the consonants round.
5. **Performance (23 Nov)**: online, too demanding for phones, tablets and old laptops. Done: every page animation
   at 30 frames a second. Plan: a performance meter (audio clock late, long tasks, bar compose and guitar-note build
   times) to find the bottleneck on each device; cheap wins (guitar notes cached or built in a worker, fewer
   harmonics in the learned leads, shared per-note effects, composing in idle time, latencyHint 'playback'); a Lite
   setting chosen by a start-up test; for phones, sections pre-rendered faster than real time (or the steady parts
   pre-rendered, the tune live), and iOS's screen-lock and memory limits.
6. **Milestone D** when ready for other listeners: projects (save, open, undo), stems, acceptance sessions.

## Where things are

```
src/core/       time, seeded randomness, noise, the order field and its settings under the lid (noisemap.ts), curves, the
                intent bus, the project model
src/theory/     pitch, scales and modes, chords, voicing, guitar shapes, rhythm, schemata
src/families/   the forty-five style recipes (house, hiphop, mellow, more, wider, guitar, soul, disco, air, folk), the verse's and the hook's
                shares (verse.ts)
src/compose/    the planner, the players, the grooves, the forms, the scenery, the arrangement (arrange.ts), the hook first (hookfirst.ts), the choir (choir.ts), the rhythm hand
                (hand.ts), the tune's range (range.ts), chords varied
                on repeats (harmony.ts), structural silence (silence.ts), the chorus words (words.ts), the triple-time
                players (triple.ts), the tune's rhythms by style (feels.ts), a piece's notes kept (frozen.ts) and the hit-craft critic
src/engine/     scheduler, timers, build and drop, the live player (and a piece written out for export), rendering ahead for phones
                (ahead.ts), the performance meter
src/sound/      instruments (synths, classic synths, the voice and backing singers, the guitar), sampler, mixer
                (with air and earth), effects, mastering, the sound session
src/app/        routing from styles to sound, responses, the taste model, rejections, proposals, what a device's sound costs (measure.ts),
                saved pieces (saved.ts, pieces.ts), a style's
                balance and dials learned (mix.ts), the dial's search (search.ts), first tracks (newcomer.ts), slow devices (slow.ts),
                a photo to a style (photo.ts)
src/export/     WAV, MIDI and ZIP writers, the recorder, a piece rendered (render.ts), stems that add up (stems.ts)
src/ui/         the road (road.ts) and each style's country (looks.ts), the dashboard dials (dials.ts), the noise map
                panel (noisemap.ts), the step grid (stepgrid.ts), the colour map, the timeline (with reaction badges and the like line), reactions,
                round announcements
lab/            the lab pages (voices.html, guitar.html, elements.html among them, each with ?auto=1 checks)
tools/          sound fetching and conversion, audio and MIDI analysis
docs/feasibility/  what Phase 0 found (README.md is the summary), listening results
```
