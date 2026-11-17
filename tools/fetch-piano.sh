#!/usr/bin/env bash
# Downloads the Salamander Grand Piano V3 subset Kumobeat uses (C1–C7 in minor thirds, velocity layers 4, 8, 12
# and 16 of 16) into .cache/downloads/salamander, then checks every file is FLAC. Licence: CC-BY 3.0, Alexander Holm.
# Afterwards, `python3 -I tools/make-piano.py` rebuilds public/sounds/piano.
set -euo pipefail
cd "$(dirname "$0")/.."
D=.cache/downloads/salamander
mkdir -p "$D"
R=https://raw.githubusercontent.com/sfzinstruments/SalamanderGrandPiano/master
curl -sf -o "$D/LICENSE" "$R/LICENSE"
curl -sf -o "$D/README.md" "$R/README.md"
notes=""
for o in 1 2 3 4 5 6; do for n in A C 'D%23' 'F%23'; do notes="$notes ${n}${o}"; done; done
notes="$notes C7"
for note in $notes; do
  for v in 4 8 12 16; do
    file="${note//%23/#}v${v}.flac"
    curl -sf -o "$D/$file" "$R/Samples/${note}v${v}.flac"
    head -c4 "$D/$file" | grep -q fLaC || { echo "Not a FLAC file: $file" >&2; exit 1; }
  done
done
echo "Downloaded $(ls "$D"/*.flac | wc -l) samples to $D"
