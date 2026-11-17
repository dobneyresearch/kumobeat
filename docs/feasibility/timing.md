# Timing (step 0.2)

Measured 17 November 2026 on the desktop test machine (Linux), Firefox (snap), headless, 48kHz. Raw data:
[timing-study.json](timing-study.json) and [timing-soak.json](timing-soak.json). Rerun with `npm run study:timing`
(about 3 minutes) and `npm run soak:timing` (10 minutes). Listen in the lab: `npm run dev`, then
http://localhost:5180/lab/timing.html.

## Method

A 16th-note hi-hat at 124 BPM. The scheduler hands each hat to the audio clock ahead of time. An onset probe on the
audio thread watches the rendered audio and records the frame where each hat actually starts, so the measurement is of
what is heard, not what was intended.

Three ways of waking the scheduler were compared:
- **Page timer:** `setInterval` on the page.
- **Worker timer:** `setInterval` in a Web Worker, posting to the page.
- **Audio-thread clock:** an AudioWorklet posting a tick every 8 render quanta.

Each was run at 50, 100 and 250ms lookahead, with no stalls and with the page deliberately frozen (busy) for 50ms
every second, 150ms every 2 seconds and 300ms every 3 seconds. 36 runs of 5 seconds each.

## Results

| Finding | Evidence |
|---|---|
| **Sounds handed over in time land exactly.** | Every hat in every unstalled run landed within 0.01ms of its target (standard deviation 0.006ms). Web Audio timing in Firefox is sample-accurate |
| **The only cause of bad timing is the page being busy for longer than the lookahead.** | Late or missing hats appeared only when a stall exceeded the lookahead. They were up to 18ms late or dropped |
| **A 250ms lookahead absorbed every stall up to 300ms in this study.** | No misses or offsets at 250ms with any stall, with any timer |
| **The worker timer is as good as the page timer** and keeps time when the page is busy (its wake-ups resume immediately after a stall). | Same results; it should also avoid background-tab throttling, which needs a manual check |
| **The audio-thread clock is worse in Firefox.** Its ticks arrive in bursts (p99 32ms between wake-ups) because Firefox renders several quanta per callback. At 50ms lookahead it caused a late hat with no stall at all. | Worklet runs |
| **`currentTime` on the page is stale during a long task**, so "late" counts on the page understate lateness. The audio-thread probe is the reliable measure. | One run had 0 late hand-overs but an 11ms late onset |
| **Output latency 19ms; `baseLatency` reported as 0.** | Firefox doesn't report `baseLatency` |

## Decisions

- **Worker timer, 250ms lookahead, 25ms interval** for the app.
- **No AudioWorklet scheduler.** It brings no benefit in Firefox.
- **The page must never block for more than about 200ms.** The composer runs in a worker (as planned), and heavy UI work
  is split up.
- A 250ms lookahead doesn't slow the music's response. Sound changes (filters, levels, build) go straight to audio
  parameters, and note changes were already planned to commit half a bar ahead. Stop silences at once by fading a
  per-run output gain; tempo and structural changes cancel queued sounds the same way.

## Soak

10 minutes, worker timer, 250ms lookahead, hats and kick at 124 BPM: **4,959 hats, none missed, every one within 0.01ms
of its target.** Timer wake-ups were 24–28ms apart throughout (mean 25.2ms).

A rerun of the study after these decisions passed all its checks; the audio-thread clock again showed bursty wake-ups
(p99 54ms) and a worst offset of 3.3ms.

## Still to check by hand

- **Background tab:** start the lab, switch to another tab for 30 seconds, come back, and check "Missed" and the offset
  columns.
- **By ear:** 10 minutes of the lab's hat and kick pattern on the real speakers, listening for flams or stumbles.
