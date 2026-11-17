# MIDI export (step 0.6)

17 November 2026.

## What is written

`src/export/midi.ts` writes Standard MIDI Files (type 1, 960 ticks per quarter note):

- **Conductor track:** tempo, time signature, key signature (A minor for the proof loop) and **section markers**
  (Intro, Groove, Hook), which a music program shows on its timeline.
- **One named track per part:** Kick, Clap, Hi-hats, Shaker and Congas on channel 10 (drums, General MIDI numbers);
  Bass, Keys, Pad and Hook on their own channels with a General MIDI instrument as a hint.
- **An Intent track:** the energy, mood, tension, order and density curves as controllers 20–24. These numbers are
  undefined in the MIDI standard, so they do nothing until a producer maps them, for example energy to a filter.
- **As played or on the grid:** "as played" keeps swing and the order-map groove; "on the grid" puts every note on its
  16th for producers who apply their own feel.

The sound lab's **Download MIDI** button (http://localhost:5180/lab/sound.html) exports the loop as heard.

## Checks

| Check | Result |
|---|---|
| Unit tests (an independent reader in `tests/unit/midi.test.ts`) | Header, tracks, tempo, meter, key, markers, channel 10 drums, note timing, lengths and velocities, controller lanes: all pass |
| A second independent reader in Python (`tools/inspect-midi.py`, no shared code) on the exported loop | 11 tracks, 511 notes, no overlapping or unclosed notes; the grid version has every note on a 16th, the played version has swing and groove offsets |

**A bug the Python reader caught:** in the "as played" file, swing pushed shaker and hi-hat notes late enough that
each still sounded when the next hit of the same drum began: 110 overlapping notes. Many synths cut the second note
short when the first one's note-off arrives. The encoder now ends every note before the next of its pitch and merges
duplicates (the pad doubled a chord tone), for every export.

## In a music program

LMMS 1.2.2 is installed, but it hangs when run without a screen (`--import … -e` never returns), so this check is by
hand: in LMMS, **Project → Import…**, choose `docs/feasibility/audio/proof-as-played.mid` (made by
`npm run check:midi`) or a file from the sound lab's **Download MIDI** button. Expect named tracks, the drums on one
kit, and 122 BPM. (LMMS doesn't display marker events; DAWs such as Reaper or Ardour do.)
