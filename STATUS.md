# Kumobeat: where we are

Handover note, updated 20 November 2026. Read this first when picking the project back up. The plan is in
[DESIGN_PLAN.md](DESIGN_PLAN.md), the structure in [ARCHITECTURE.md](ARCHITECTURE.md), the step list in
[BUILD_STEPS.md](BUILD_STEPS.md) and settled choices in [DECISIONS.md](DECISIONS.md). The thinking behind it, the
ideas and metaphors and where they are heading, is in [DIRECTIONS.md](DIRECTIONS.md).

## In one paragraph

Kumobeat composes music live in twenty-nine styles (seven groups: Dance, Hip-hop, Mellow, Pop & global, Guitar bands, Soul & funk, Folk), in four-four, three-four and six-eight, and lets you steer it. Press Play and a piece starts in about a second;
energy and mood (and, under More controls, each time round, variation and the hook sound) change it from the next bar line. Pieces don't loop: each time
round is a new chapter, and every piece takes its own shape. A piece is a journey: mostly on the motorway (its own
groove), with detours that change the scenery (a backroad, hills, a lake, a castle) and come back. You can ask for
scenery by name. A new piece or style morphs in over eight bars like a DJ mix. You can react to a moment (love,
samey, off), turn a like dial that steers how restless the journey is, stay in a section, keep a piece (it reopens where you kept it) and record what you hear as
a mastered WAV and MIDI. In the author's words it has gone from "telephone music" to "starting to sound like real
music", and the variation (the random-sheet idea applied to sound) is "absolutely key". This is the toy, Phase 1 of
the plan.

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

**In the toy**, all changes land on the next bar line and are marked ahead on the timeline. Play stands alone, the
responses sit in one group beside it, and the less used controls are folded under **More controls** (it remembers
whether you left it open). Hover over a button or style for what it does.

| Control | Key | What it does |
|---|---|---|
| Play / Stop | Space | Starts a piece in the chosen style |
| Styles (Dance, Hip-hop, Mellow, Pop & global), Surprise me | | A new piece in that style, morphed in over eight bars |
| Another one | N | A new piece in the same style, morphed in: the best of six candidates by craft and your taste (one in five explores) |
| Reactions: ♥ Love, zz Samey, ⇄ Ugh | 1–3 (L for Love) | A coloured badge on the timeline at that moment. Samey takes a detour from the next phrase; Ugh swaps the tune instrument for this piece and goes somewhere of another colour |
| Scenery: Motorway, Backroad, Hills, Lake, Castle | | Go there from the next four-bar phrase: the button lights at once and counts down ("in 3 bars"); a coloured strip on the timeline shows it ahead, and it's announced when it arrives. Backroad: other chords, a broken beat, the tune developed, a touch slower. Hills: up a key, busier, a touch faster. Lake: brighter, slow chords, the drums a whisper, a pad, the tune resting. Castle: darker, half time, the tune doubled below |
| Listen as: Drive, DJ set, Album | | Drive: one continuous piece changing scenery; new pieces blend in (a lane change) when asked. DJ set: a new piece every few minutes, blended, through a tunnel when the style changes. Album: tracks that end (a fade, or a turn: slowing, ringing out, a breath) and start afresh |
| Like dial (beside the timeline) | ↑ ↓ | Turn it as you listen: a green line on the timeline follows it. It steers: low, more detours (held low, a detour at the next section); high, it stays on course. Left alone it drifts back to rest, a little below the middle; at "love it" it stays. Read with a 1.5 s delay per section; when a piece ends it says where you peaked |
| Stay here / Move on | S | Loops the section you're in, still varying, until pressed again |
| ＋ Keep | K | Adds the piece, your settings and where you were to the Kept list; click one to play it from there |
| Build & drop (More controls) | B | A two-bar build from the style's own vocabulary, then the drop or chorus |
| ● Record | R | Records what you hear; when stopped, a mastered WAV and a MIDI file to download |
| Colour map (the main control) | arrows when focused | Drag across it to steer: across is dark to bright, up is calm to intense. The white dot is the music, gliding there; places (Motorway, Backroad, Hills, Lake, Castle) sit where they belong: tap one to go there. Let go hands the energy back to the piece |
| Energy (More controls) | | Follows the piece, or untick "follow the piece" to drive it (the map sets it too) |
| Mood (More controls) | | Dark ↔ bright: recomposes the same piece in a darker or brighter mode, on the next phrase line with a turnaround (the map sets it too) |
| Richness | | Stripped ↔ rich (jazz to James Brown and back): stripped keeps the groove, the riff and plain chords; rich adds ninths, more comping, ornaments, lead-ins and fills. The middle is the piece as it is |
| Variation (More controls) | | Exact ↔ loose: how much each hit differs in tone, length, level and timing (default 0.7) |
| Each time round (More controls; was Evolve) | | Much the same ↔ grows and changes: how much the piece changes when it comes round again: new chords, a new shape, the tune developed, sometimes up a key (default 0.5). Each new round says what changed. Changes of piece or style always blend, whatever this is set to |
| Hook sound (More controls) | | The melody's instrument. Left at "the style's own", each piece picks one of its style's (half the time the style's usual one). Fourteen: soft pluck, vibraphone, kalimba, marimba, grand piano, flute, tenor sax, horns, clarinet, violin, harp, glockenspiel, harmonica, ocarina |

**The lab pages**, for focused listening and checking (same server):

| Page | For |
|---|---|
| /lab/sketch.html | One whole composed piece per style and seed, rendered, with WAV and MIDI download |
| /lab/sounds.html | Every recorded sound, with pads and grooves |
| /lab/listen.html | Blind A/B listening tests |
| /lab/drop.html | The original build-and-drop experiment |
| /lab/sound.html, /lab/timing.html, /lab/composer.html | Phase 0 proofs |

## What exists

- **Fifteen styles, in four groups:**
  - Dance: Euro house, deep house, Afro house (a recorded percussion section on the son clave), nu-disco, UK garage
    (the two-step: skipping kick, heavy shuffle, rimshots, a bouncing bass riff), drum & bass (liquid: a recorded
    breakbeat with ghost notes and ride at 170+ BPM, a slow sub, piano chords).
  - Hip-hop: boom-bap, trap (half time, hi-hat rolls in 16ths, triplets and 32nds, a long 808).
  - Mellow: lo-fi hip-hop, bossa nova (the clave on a side stick, a bass that anticipates the beat, soft piano
    comping, vibraphone), café jazz (swung ride and brushes, a walking bass, Charleston piano, vibraphone).
  - Pop & global: Euro pop (Stromae-like dance chanson, with the Andalusian cadence), amapiano (the log drum's tune, a
    shaker throughout, woodblocks, jazzy piano), reggaeton (the dembow's 3+3+2 in drums, bass and piano), ska (the
    skank on every off-beat, a walking bass, rimshots on 2 and 4).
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
- **Scenery** (19 Nov, `src/compose/scenery.ts`): each chapter is the motorway or a short detour that changes mood,
  harmony, tempo (glided) and sometimes the drum pattern; how often depends on the dial, and any can be asked for.
- **The tune, played:** straight the first time, then with accents, pushed notes, grace notes, looser or tighter
  phrasing and the odd note left out; each note's tone follows its touch.
- **Evolution:** each time round a piece becomes a new chapter: maybe another progression, other section lengths and
  shape, a developed hook (same rhythm, new contour), or a key lift. The "Each time round" lever sets how much, and each new round says what changed.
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

`npm run check:all` runs everything (about 40 minutes now): 1,597 unit tests and the browser checks in headless
Firefox, including one that plays the toy end to end (51 checks: morphs, evolution, scenery, reactions, the dial's
steering and drift, stay, record, the style groups, proposals…). `npm run check:sketch` renders all twenty-nine styles
to −14 LUFS (about 11 minutes); `npm run check:voices` (56), `check:guitar` (26) and `check:elements` (7) check the
synth voices and horns, the guitars and the air and earth mix; `npm run check:sounds` plays every recorded set (17).
All passed on 20 Nov. The browser checks can run side by side on other ports (`APP_PORT=5193 REPORT_PORT=8793 npm run
check:sketch`). Don't edit source files while a browser check runs: the dev server reloads the page and the check
starts again (this is what made long runs time out on 19 Nov).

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
| Morphs | Heard 18 Nov: "more flow but still not a seamless blend", OK for now. Doesn't bridge keys; two pieces in distant keys overlap for a few bars |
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
| The noise map under the lid (step 42) | A panel under More controls: how loosely each of eight players plays, bar by bar (cool tight, warm loose), and what the composer leans towards for eight kinds of choice (scat, phrasing, bass fills, strums, arranging, chord swaps, silences, swing), with a cursor and the sections. Drag to paint bars tighter (or looser, or Shift); Re-roll; Area size ×¼ to ×4. The map's areas now count for the sound: each player's drift 0.5× to 1.5× the Variation lever by its area (1× on average). The playing follows at once; the composer's leans from the next time round |
| The road view (step 26, first version) | In the timeline's place (Road / Timeline, or V): driving into the music. Posts on the beat, a tall lit one at each bar; the next ten bars on the road ahead, so what's coming arrives from the horizon: each scene's verges and horizon (the town, hedged lanes and trees, rolling hills, a lake under mountains, a castle, cloud banks, cut stone, chimneys and furnace glow), signposts for sections, rounds, the next piece, an exit two bars before a change of scenery, and what you've asked for. Mood is the time of day (stars at night), warmth the light and the sun, air a wider sky with more cloud, earth dust and rough verges; a build climbs a crest and the drop flashes over it; streaks at the sides as the energy rises; the car drifts as the music moves on the map. `lab/road.html` shows each scene |
| The drive centre (20 Nov, the author: "a good start… almost a drive centre, possibly with the styles/directions around the outside and then some dials to act as controls") | In the road view: the styles as turnings either side of the road (darker and earthier groups to the left: hip-hop, mellow, guitar bands, folk; brighter to the right: dance, soul and funk, pop and global, and Surprise me), the style list below hidden; a dashboard of six dials under the road (energy as a speedometer, its needle following the piece until you turn it; mood, richness, earth and air, variation, each time round), dragged, wheeled or keyed, working the same levers as the sliders. Signs stay in view on a bend. Next: a look of its own for each style |
| By-hand checks | Timing lab by ear; a background tab; opening a MIDI export in LMMS |
| Other listeners | The groove, the boom-bap kit and the taste for simplicity want testing with the people in their early twenties |

## Suggested next steps

The music side is, in the author's words, "completing a stack": every style, metre, phrasing and arrangement asked
for so far is in (20 Nov). What remains there is listening and refining; the next work is the interface.

1. **Listen** to the second session's work: Motown (does the tune now have its purpose?), the swing crooner, pub folk,
   the Irish jig and the musette waltz, the chorus words, the silences, Euro-disco pop's minor verses, the elements on
   the map. And the first session's unheard parts (the arrangement's levels, metal's tune 5 dB under).
2. **The drive centre, growing:** a look of its own for each style (its landscape and its light); then the driving controls (accelerate for energy and tempo, change lane for variation, the radio for style, horn and lights for one-off moments), autopilot shown, signposts you can take (click an exit).
3. **The photo to a style** (step 34).
4. Milestone C's other open items: the dial as a search (27), a slip road between pieces.

## Where things are

```
src/core/       time, seeded randomness, noise, the order field, curves, the intent bus, the project model
src/theory/     pitch, scales and modes, chords, voicing, guitar shapes, rhythm, schemata
src/families/   the twenty-nine style recipes (house, hiphop, mellow, more, wider, guitar, soul, disco, air, folk)
src/compose/    the planner, the players, the grooves, the forms, the scenery, the arrangement (arrange.ts), chords varied
                on repeats (harmony.ts), structural silence (silence.ts), the chorus words (words.ts), the triple-time
                players (triple.ts) and the hit-craft critic
src/engine/     scheduler, timers, build and drop, the live player
src/sound/      instruments (synths, classic synths, the voice and backing singers, the guitar), sampler, mixer
                (with air and earth), effects, mastering, the sound session
src/app/        routing from styles to sound, the kept library and responses, the taste model, proposals
src/export/     WAV and MIDI writers, the recorder
src/ui/         the timeline (with reaction badges and the like line), reactions, round announcements
lab/            the lab pages (voices.html, guitar.html, elements.html among them, each with ?auto=1 checks)
tools/          sound fetching and conversion, audio and MIDI analysis
docs/feasibility/  what Phase 0 found (README.md is the summary), listening results
```
