#!/usr/bin/env python3
"""Check exported archives with other programs: unzip by Python, sound and loudness by ffmpeg, MIDI by inspect-midi.py.

Usage: tools/check-export.py file.zip...   (no code shared with Kumobeat)
"""
import json, os, re, subprocess, sys, tempfile, zipfile

here = os.path.dirname(os.path.abspath(__file__))
bad = 0
for path in sys.argv[1:]:
    with tempfile.TemporaryDirectory() as d:
        z = zipfile.ZipFile(path)
        assert z.testzip() is None
        for n in z.namelist():
            assert not n.startswith('/') and '..' not in n, n
        z.extractall(d)
        wavs = sorted(os.path.join(r, f) for r, _, fs in os.walk(d) for f in fs if f.endswith('.wav'))
        mix = [w for w in wavs if ' stems' not in w][0]
        stems = [w for w in wavs if ' stems' in w]
        out = subprocess.run(['ffmpeg', '-nostats', '-i', mix, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
        tail = out[out.rindex('Summary'):]
        lufs = float(re.search(r'I:\s+(-?[\d.]+) LUFS', tail)[1])
        peak = float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', tail)[1])
        # The stems added by ffmpeg, the mix taken from them: what is left.
        n = len(stems)
        args = ['ffmpeg', '-nostats']
        for w in stems + [mix]:
            args += ['-i', w]
        graph = f"[{n}:a]aformat=dblp,aeval=-val(0)|-val(1)[less];" + ''.join(f'[{i}:a]' for i in range(n)) + f"[less]amix=inputs={n + 1}:normalize=0,astats=metadata=0"
        out = subprocess.run(args + ['-filter_complex', graph, '-f', 'null', '-'], capture_output=True, text=True).stderr
        left = re.findall(r'Peak level dB: (\S+)', out)[-1]
        mid = [os.path.join(d, f) for f in os.listdir(d) if f.endswith('.mid')][0]
        m = json.loads(subprocess.run([sys.executable, '-I', os.path.join(here, 'inspect-midi.py'), mid, '--json'], capture_output=True, text=True, check=True).stdout)
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mix], capture_output=True, text=True).stdout)
        ok = abs(lufs + 14) < 0.35 and peak <= -0.9 and float(left) < -115
        bad += not ok
        print('ok  ' if ok else 'FAIL', os.path.basename(path), f'{lufs} LUFS, {peak} dBTP; stems less mix {left} dB; {dur:.1f} s;', json.dumps(m)[:400])
sys.exit(bad)
