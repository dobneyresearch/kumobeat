# Kumobeat: where we are

Handover note, updated 24 November 2026 (sixth session). Read this first when picking the project back up. The plan is in
[DESIGN_PLAN.md](DESIGN_PLAN.md), the structure in [ARCHITECTURE.md](ARCHITECTURE.md), the step list in
[BUILD_STEPS.md](BUILD_STEPS.md) and settled choices in [DECISIONS.md](DECISIONS.md). The thinking behind it, the
ideas and metaphors and where they are heading, is in [DIRECTIONS.md](DIRECTIONS.md).

## In one paragraph

Kumobeat composes music live in forty-four styles (eight groups: Dance, Hip-hop, Mellow, Pop & global, Guitar bands,
Soul & funk, Folk, Classical), in four-four, three-four and six-eight, and lets you steer it. Press Play and it drives through
the tracks: each about two and a half minutes (house and furniture music longer, never past 400 seconds unless you
stay), blending one into the next, the next one shown as Up next;
Surprise me picks the next tracks' styles for you. Under the road a dashboard: your mix of the rhythm, bass, lead and drums (each with a meter, ▲ ▼, and Change to
play it another way), the tempo, and the love-it ↔ change-it slider; a rejection model makes what you turn away from
come up less often. Each song is a story: a close first verse, open choruses, a half-time turn, a biggest last
chorus, its own signature moment, harmony that now and then surprises, and no cheap key change. The screen is a drive centre: the road runs into the music (posts on the beat, signposts for what's
coming, each style's own country on the horizon), the styles are turnings either side, and a slider runs from love it
to change it, with Stay here above and Change it below. Play, Keep, Record, Keep that and Listen as sit together;
everything for driving the music yourself (dials, reactions, scenery, the colour map, every setting, the noise map)
is under Advanced. In the author's words it has gone from "telephone music" to "starting to sound like real music",
the music side "completing a stack". This is the toy, Phase 1 of the plan.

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
| Full screen | Listen (⛶ on the road) | F | The road fills the screen, the dashboard floating over it; Esc or ⛶ to come back |
| The road / the timeline | Listen | V | The road: driving into the music, signposts for sections, rounds, exits and the next piece. The timeline: a block per beat |
| Styles as turnings, Surprise me ✦ | Listen (either side of the road) | | A style: its next track from the next phrase line, and the tracks stay in it. Surprise me: a setting; each next track's style picked for you from your taste, shown as Up next |
| Love it ↔ change it slider | Listen (the dashboard) | ↑ ↓ | Turn it as you listen. Low, more detours; high, it stays on course. Left alone it drifts back to rest |
| Stay here / Move on | Listen (the dashboard, above the slider) | S | Loops the section you're in, and the track won't end, until pressed again |
| Change it ⏭ | Listen (the dashboard, below the slider) | N | The next track (Up next), from the next phrase line. Also a rejection: of the style, or of a scene that arrived in the last eight bars, which then come up less often |
| Your mix: Rhythm · Bass · Lead · Drums, Tempo | Listen (the dashboard) | | ▲ ▼ set your balance (or the tempo, gliding); each strip's meter shows its part playing. Change under each part: | That part played another way from the next bar: the lead another instrument from the style's own; the rhythm another keyboard (grand, upright, electric piano) where it's on keys; the bass a double bass for a bass guitar or back; the drums the other kit; and always a new take of the pattern. Each press is a rejection: what was playing comes up less often |
| ＋ Keep | Listen | K | Adds the piece, your settings and where you were to the Kept list |
| ● Record | Listen | R | Records from now; when stopped, a mastered WAV and a MIDI file |
| ⟲ Keep that, 30 s / 1 / 2 min | Listen | J | Saves what you just heard (the recorder always listens), mastered, with its MIDI |
| Listen as: Drive, DJ set, Album | Listen | | Drive: each track blends into the next over eight bars. DJ set: tracks blended (a tunnel when the style changes), sometimes moving to another style you like. Album: tracks end with a turn or a fade |
| Tracks | Listen | | The last four tracks, the one playing (time, length, progress) and Up next (click to go now) |
| Dials: energy, mood, richness, earth ↔ air, variation, each time round | Advanced | | Drag, wheel or arrow keys; the same as the sliders. Energy's needle follows the piece until you turn it |
| Reactions: ♥ Love, zz Samey, ⇄ Ugh | Advanced | 1–3 (L) | A badge at that moment. Samey takes a detour; Ugh swaps the tune instrument and goes somewhere of another colour |
| Scenery | Advanced | | Motorway, Backroad, Hills, Lake, Castle, Clouds, Quarry, Forge: go there from the next phrase (the quarry only when asked for) |
| Colour map, richness, earth ↔ air, Let go | Advanced | arrows | Drag to steer (across dark to bright, up calm to intense); tap a place to go there |
| More controls | Advanced | B (build) | Energy, mood, each time round, chorus words, variation, hook sound, build and drop |
| Under the lid: the noise map | Advanced | | Each player's looseness and the composer's leans across the bars; paint tighter or looser, re-roll, area size |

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
| /lab/road.html | The road view: every scene, a build and drop, signs, and each style's country, moving at 120 bpm |

## What exists

- **Twenty-nine styles, in seven groups** (the full list is in `src/families/`; the history of each is in the table
  under Known gaps): Dance (Euro house, deep house, Afro house, nu-disco, UK garage, drum & bass, disco), Hip-hop
  (boom-bap, trap), Mellow (lo-fi hip-hop, bossa nova, café jazz, furniture music, Celtic air, swing crooner), Pop &
  global (Euro pop, amapiano, reggaeton, ska, Euro-disco pop), Guitar bands (British beat, grunge, metal), Soul & funk
  (Motown, funky soul, funk, soul ballad), Folk (pub folk, Irish jig in 6/8, musette waltz in 3/4).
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

`npm run check:all` runs everything (about 45 minutes): about 1,865 unit tests and the browser checks in headless
Firefox, including one that plays the toy end to end (70 checks: changes of track and style and the blend, the tabs,
the track list, Surprise me, Change it pressed twice, the mixer and its Change buttons, the tempo, the road and its
signs, the dials, the noise map, scenery, reactions, the dial, stay, record, Keep that, proposals…). `npm run
check:sketch` renders all thirty-three styles to −14 LUFS (about 11 minutes); `check:voices` (74), `check:guitar` (29)
and `check:elements` (7) check the synth voices, horns and percussion, the guitars and the air and earth mix;
`check:sounds` plays every recorded set. `npm run check:soak` plays each listening mode for ten minutes in the real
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

**Where we are (24 Nov, sixth session).** To hear: the lead's range slider, the lead guitar's picking, and the list
below. From the author: the slow laptop again with ?perf (first measured before the leak was fixed: 62 s of 192 behind,
16.7 s lost), Android Firefox's message, the credits wording, the syllable recordings for the consonants round. Next:
chord-written choir parts placed by the song's structure; realism of the leads in the organic styles. If needed: phone
pre-rendering, the learned-sax check's flakiness (and `arrange.test.ts`, which once ran past its
5 s under load).

**Built in the sixth session (24 Nov), not yet heard:**
- **The stuck 0:00 timer found and fixed**: a change was marked at a bar of the track before and held the next one back until the new track had played as many bars (a slow track after a quick one, in the drive); `check:track-end` has it now. **The singer's label** follows what is heard, and a singer keeps their own octave (`atHome`; the octave moves are gone). **A paired vocal** (`Duet`): Vocal goes low, high, pair.
- **The playlist and the interface**: each style ticked on or off the playlist (`offPlaylist`), or a whole group; Surprise me and the DJ set choose only from it. The style lists fold by group. The four elements in the road's corner (`src/ui/elements.ts`, steering as the colour map does). Dials turn by going round them (`src/ui/turning.ts`, from the author's own dial code): the lead's five places and the range, in the road's right corner across from the elements, each with a ring that lights; and the dashboard's. The mix stays as buttons. Variation and Range are sliders by the tempo too; the Lead dial alone is on the road, its places by letter. Surprise me is on from the start. Singing is under Variation (ooh aah, la-la, scat, words plain or sung); each part has a pause. The strips are two rows of four dials on dark grey; the volumes start at each style's measured balance (`src/app/balance.ts`, `npm run measure:balance`, to be run again when mixes change). Measured with it: the lead is 15 dB under the whole in metal and dance anthem, 13–17 in trap, reggae, reggaeton, disco, grunge, ska and afro-house (3–10 elsewhere or so): to be judged by ear.
- **A choir in parts** (`src/compose/choir.ts`): eleven styles (the soul ballad is in six-eight, not yet); none in the first chorus, the inner parts, then all four. **The jig reworked** (three gears, a moving bass, a lilt).
- **Soaks (24 Nov)**: on a quiet machine, 24 minutes of Lite on two cores and of Full, no audio lost, no late notes, one session alive; 90 and 62 minutes on a busy one kept playing with no late notes, but lost 34 s and 23 s of audio (and one 4.5 s gap in Lite).
- **Lite**: 4–27% less audio work (`check:lite-cost`); the next track's recordings fetched early. A chord struck twice at once after a pause, in every style, struck once.
- **The rhythm hand** (`src/compose/hand.ts`, `hand.test.ts`): a stroke language in four-bar phrases placed by the song, for British beat, Britpop, anthem, grunge, country (with three-string arpeggios), the jig and the musette. Bars the same as the one before: British beat 54% to 8%, country 79% to 18%, the jig 36% to 1%, the musette 91% to 16%.
- **The first guitar listening round** (24 Nov, `docs/feasibility/listening/guitar-listen.json`): rhythm, the plain strum chosen in 9 of 12, the hand in 2 (country's three-string arpeggios, the musette), neither for the jig ("very boring and lack liveliness"): the hand is now an ornament (`Hand.dose`, 10–36% of bars; the musette 89%, the jig 57%, with a lilt). Pluck: 'before' 3 of 7, 'spoken, light' 1, 'picked' 1, none 2 (country's open sound "plasticky", jazz "electronic"); connection mattered most. The app now plays 'played': connected, lightly spoken, rakes and squeals placed like throws, a box and sympathetic strings on the wooden guitars, pickups for country and jazz. **A second round waits for the author** on the same page (`guitar-listen-2.json`).
- **Guitar listening page** (`lab/guitar-listen.html`, `npm run check:guitar-listen`): the pluck blind (before, picked, spoken light and strong), single plucks, the rhythm hand, the string, real players, and recording their own guitar (`private/guitar/`).
- **Key changes banned outright** (the author): a piece's home note and mode are fixed when it starts (`keyFor`, `Journey.key`). The scenery's mood had picked the mode too (the lake, clouds and castle turned 97 of 880 chapters major or minor, in 17 styles), as had the mood dial mid-piece; both now only brighten or darken the sound (`key.test.ts`). Chords borrowed from outside the key, a bar at a time (`surprises`), are still there.
- **The lead's range** (slider by the lead dial; `src/compose/range.ts`, `leadRangeFor`, `singerFor`): 0 pop (G3–C5) to
  1 opera / instrumental (D4–A5, as written). Each style has its own place; it holds for lead instruments too (a flute
  keeps its floor). The tune's range is decided when a piece starts; the singer's manner changes at once. The keys and
  pad make room under a lowered tune (`underTheTune`): without it a third of the tune's notes had the accompaniment
  over them. A voice chosen mid-piece takes the octave that strains least (`octaveFor`). Replaces the fixed four
  semitones of the day before. Kept pieces come back with the tune as kept (older ones as then written).
- **Lead guitar picking** (`guitar.ts`; LEADS section 12).
- **The session leak**: every finished track's whole sound kept running for good (the meters' silent path to the
  output, and the rider's worklet); now let go of. **Lite is always an album**, one track's sound at a time, 12 frames a
  second.
- **Fixed**: the timpani (the chord's root; they played the chord before's), the man among the backing singers (held
  flat), the dub's throws and the Wall of Sound's doubling (in the wrong sections after a blend or a steer).

**Built on 24 Nov, to hear** (all tested, none heard unless said):
- **Singers.** The low (male) singer, heard: "The new 'male' voice really improves the guitar bands".
  An octave down, a mouth 16% bigger, less breath, a narrower vibrato; the style's own where records are mostly sung
  by men (`LOW_SINGER` in `src/app/route.ts`); Vocal clicked again swaps singer, kept. **The sung range**: a piece
  whose lead is the voice when it starts is written four semitones lower, B♭3–F5 (`src/compose/range.ts`; the middle
  now A4, over E5 5% of the time; the low singer an octave under); Vocal chosen mid-piece sings the tune where it is.
  **Human pitch**: each note found from a little off and settling, flat when straining above the easy range (G3–C5,
  G2–C4), wobbling under it; trained, steadier singers in Classical and the Celtic air. Backing singers two
  different people; guitar bands harmonise in every chorus; the choir's low notes sung by men. Metal's vocal rasp
  capped (the author: "a bit too much overdrive").
- **Styles.** Classical, a new group: Minimal and Nocturne (heard: "really like", especially with the Vocal lead),
  Crescendo (its tune passed between soloists; timpani and a side drum now, not a kit), Furniture music moved here.
  The two chansons moved to Folk. Dance anthem; Anthem's Burundi toms; dub placed in reggae's dub section only; the
  hiss down in Latin sung. Dropped: skiffle, pub folk.

**Done (24 Nov): the lead "Change" button as a five-way dial**: Style (the style's own choice), Piano,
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
src/families/   the twenty-nine style recipes (house, hiphop, mellow, more, wider, guitar, soul, disco, air, folk)
src/compose/    the planner, the players, the grooves, the forms, the scenery, the arrangement (arrange.ts), chords varied
                on repeats (harmony.ts), structural silence (silence.ts), the chorus words (words.ts), the triple-time
                players (triple.ts) and the hit-craft critic
src/engine/     scheduler, timers, build and drop, the live player
src/sound/      instruments (synths, classic synths, the voice and backing singers, the guitar), sampler, mixer
                (with air and earth), effects, mastering, the sound session
src/app/        routing from styles to sound, the kept library and responses, the taste model, proposals
src/export/     WAV and MIDI writers, the recorder
src/ui/         the road (road.ts) and each style's country (looks.ts), the dashboard dials (dials.ts), the noise map
                panel (noisemap.ts), the colour map, the timeline (with reaction badges and the like line), reactions,
                round announcements
lab/            the lab pages (voices.html, guitar.html, elements.html among them, each with ?auto=1 checks)
tools/          sound fetching and conversion, audio and MIDI analysis
docs/feasibility/  what Phase 0 found (README.md is the summary), listening results
```
