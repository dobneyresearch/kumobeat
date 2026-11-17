# Composer speed (step 0.5)

17 November 2026, Firefox on the desktop test machine. Raw data: [composer-study.json](composer-study.json). Rerun with
`npm run check:composer` (about a minute, silent), or by hand at http://localhost:5180/lab/composer.html.

## Method

A stand-in composer (`src/engine/dummy-composer.ts`) does the kind of work the real one will, for five players per bar:
the order map on every drum hit, 16 candidate bass patterns scored for syncopation and kick clashes, a voice-leading
search over chord voicings, 64 candidate hook motifs scored for shape, and a texture event. It runs in a Web Worker
(`src/engine/composer.worker.ts`).

1. **Benchmark:** 500 bars composed back to back in the worker.
2. **Live:** the real scheduler plays at 126 BPM only from bars that have arrived from the worker, and asks for the bar
   two ahead as each bar starts. A bar needed before it arrives counts as running dry. Run at the normal workload and
   at 100× and 1000× (each bar composed that many times over).

## Results

| Test | Result |
|---|---|
| One bar in the worker | p99 1 ms (Firefox rounds its timer to 1 ms; the mean is below that) against a 1,905 ms bar |
| Live, normal workload | Never ran dry; every bar arrived at least 2 bars early |
| Live, 100× workload | 12 ms per bar; never ran dry |
| Live, 1000× workload | 92 ms per bar; never ran dry |

## Decision

**The composer stays in TypeScript, in a worker.** It has more than a thousandfold headroom, so Rust and WebAssembly
are not needed for speed. A horizon of 2 bars is ample; it stays as the default.
