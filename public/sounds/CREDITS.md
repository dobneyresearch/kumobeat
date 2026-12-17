# Sound credits

Everything not listed here is synthesised in code.

| Folder | Sounds | Source | Author | Licence |
|---|---|---|---|---|
| `piano/` | Grand piano (Yamaha C5), 100 recordings | [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3), via [sfzinstruments](https://github.com/sfzinstruments/SalamanderGrandPiano) | Alexander Holm | [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `drumkit/` | Acoustic drum kit: two kicks, two snares, side stick, hi-hats (closed, pedal, half-open, open), ride, ride bell, crash, two toms; 109 recordings | [Salamander Drumkit](https://archive.org/details/SalamanderDrumkit), via [studiorack](https://github.com/studiorack/salamander-drumkit) | Alexander Holm | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) (share-alike applies to these samples, not to music made with them) |
| `percussion/` | Congas, quinto, tumba, bongos, claps, shakers, tambourine, cowbells, claves, cabasa, cajon, agogo, guiro, woodblocks, snare; 164 recordings | [VCSL](https://github.com/sgossner/VCSL) | Versilian Studios and contributors | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) (public domain) |
| `upright/` | Yamaha upright piano, 38 recordings | VCSL | Versilian Studios and contributors | CC0 |
| `vibes/` | Vibraphone, soft mallets, 22 recordings | VCSL | Versilian Studios and contributors | CC0 |
| `kalimba/` | Kalimba (Kenya), 15 recordings | VCSL | Versilian Studios and contributors | CC0 |
| `marimba/` | Marimba, 30 recordings | VCSL | Versilian Studios and contributors | CC0 |
| `trumpet/` | Trumpet, sustained, 20 recordings | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | Versilian Studios | CC0 |
| `trombone/` | Tenor trombone, sustained, 31 recordings | VSCO 2 Community Edition | Versilian Studios | CC0 |
| `flute/` | Flute, sustained with vibrato, 10 recordings | VSCO 2 Community Edition | Versilian Studios | CC0 |
| `sax/` | Tenor saxophone, with vibrato, 19 recordings | VCSL | Versilian Studios and contributors | CC0 |
| `clarinet/` | Clarinet, long sustains, 33 recordings | VSCO 2 Community Edition | Versilian Studios | CC0 |
| `violin/` | Solo violin, arco with vibrato, 30 recordings | VSCO 2 Community Edition | Versilian Studios | CC0 |
| `harp/` | Concert harp, 40 recordings | VCSL | Versilian Studios and contributors | CC0 |
| `glock/` | Glockenspiel, 18 recordings | VCSL | Versilian Studios and contributors | CC0 |
| `harmonica/` | Hohner Special 20 harmonicas in C and F, 17 recordings | VCSL | Versilian Studios and contributors | CC0 |
| `ocarina/` | Ocarina, with vibrato, 10 recordings | VCSL | Versilian Studios and contributors | CC0 |

**The electric guitars** are synthesised here (a plucked string); how long each harmonic rings, its level after the pick, and the
pick's brightness are fitted to measurements of the electric guitars in [The NSynth Dataset](https://magenta.tensorflow.org/datasets/nsynth)
(Google Inc.; Engel et al., 2017), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: no recording is
included or played; only medians across its 47 electric guitars are kept (`docs/feasibility/guitar/electric.json`,
`src/sound/instruments/guitar-electric.ts`). NSynth is recorded at 16 kHz: above 7.6 kHz the model fills in. Rebuilding: the NSynth
JSON/WAV sets into `private/training/nsynth/guitar/` (only `guitar_electronic_*` and `examples.json` are needed), then
`python3 -I tools/learn-electric.py private/training/nsynth/guitar docs/feasibility/guitar/electric.json src/sound/instruments/guitar-electric.ts`.

**The singing voice** is synthesised here; its vowels' resonances and the fall of its buzz are fitted to measurements of
[VocalSet: A Singing Voice Dataset](https://zenodo.org/records/1442513) by Julia Wilkins, Prem Seetharaman, Alison Wahl and
Bryan Pardo (Northwestern University, 2018), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: no
recording is included or played; only averages across the singers (spectral envelopes by vowel, sex and register, vibrato and
breath) are kept (`docs/feasibility/voice/`), and the numbers fitted to them (`src/sound/instruments/voice-learned.ts`).
The learned voice (Lead sound: Learned, with a singer) plays two small networks learned from the same singers' long tones, slow
scales and arpeggios, a woman's and a man's (`public/models/voice-f-net.json`, `voice-m-net.json`; `tools/train-voice-net.py`).
Rebuilding: download `VocalSet11.zip` from that page, unpack it into `private/training/vocalset/`, then
`python3 -I tools/learn-voice.py` and `python3 -I tools/fit-voice.py`.

**The sung voice** (`?voice=next`, LEADS 22) is synthesised here; the widths of its resonances, how much it brightens as it is sung
harder and how breathy it is were set by measuring it against
[vocadito: A dataset of solo vocals with f0, note, and lyric annotations](https://zenodo.org/records/5578807) by Rachel Bittner,
Katherine Pasalo, Juan José Bosch, Gabriel Meseguer-Brocal and David Rubinstein (2021), licensed
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), beside VocalSet. Changes: no recording is included or played, and nothing is
learned from them; they were measured (`tools/compare-voices.py`) and the voice's settings chosen by hand. Rebuilding: unpack the record's
`vocadito.zip` into `private/training/vocadito/`.

**Share-alike.** Songs made with Kumobeat that contain the drum kit's sounds (and every piece uses at least its crash cymbal) must be shared under the same licence, CC BY-SA 3.0, crediting Alexander Holm's Salamander Drumkit. If that is unacceptable, replace those sounds with others before you publish. Exported MIDI and saved pieces contain no recordings, so they are not affected.

The wind samples are named an octave low in their sources (middle C as "C3"); the build corrects this, checked by
pitch detection.

**Changes made to all of them:** a subset of notes, layers and takes; trimmed to the attack; cut to length with a fade;
resampled to 48 kHz; levels set (per velocity layer for the drum kit, per voice for percussion, per set for pitched
instruments); encoded as Opus. Each folder has its `manifest.json` (with the original file name of every sample) and its
licence text.

**Rebuilding:** `tools/fetch-piano.sh` and `python3 -I tools/fetch-sounds.py` download the originals into
`.cache/downloads/`; `python3 -I tools/make-piano.py` and `python3 -I tools/make-samples.py` rebuild these folders.
