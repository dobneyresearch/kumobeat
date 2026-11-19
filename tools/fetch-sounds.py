#!/usr/bin/env python3
"""Download the recorded sound sets Kumobeat uses into .cache/downloads/<set>/, one folder per set.

Only files from the listed public repositories are fetched, and every file is checked to be WAV or FLAC audio.
The piano has its own script (tools/fetch-piano.sh). Afterwards, tools/make-samples.py builds public/sounds/.
Usage: python3 -I tools/fetch-sounds.py [set ...]
"""
import json, os, sys, urllib.parse, urllib.request

VCSL = 'https://raw.githubusercontent.com/sgossner/VCSL/master'
VCSL_TREE = 'https://api.github.com/repos/sgossner/VCSL/git/trees/master?recursive=1'
DRUMKIT = 'https://raw.githubusercontent.com/studiorack/salamander-drumkit/master'
VSCO = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master'
VSCO_TREE = 'https://api.github.com/repos/sgossner/VSCO-2-CE/git/trees/master?recursive=1'


def drumkit_files():
    files = []
    def take(name, layers, count):
        for layer in layers:
            for i in range(1, count + 1):
                files.append(f'Samples/{name}_OH_{layer}_{i}.flac')
    take('kick', ['P', 'F', 'FF'], 4)
    take('kick2', ['P', 'F', 'FF'], 4)
    take('snare', ['Ghost', 'MP', 'F', 'FF'], 4)
    take('snare2', ['Ghost', 'MP', 'F', 'FF'], 4)
    take('snareStick', ['F'], 4)
    take('hihatClosed', ['P', 'F'], 8)
    take('hihatOpen', ['P', 'F'], 3)
    take('hihatSemiOpen3', ['P', 'F'], 3)
    take('hihatFoot', ['MP'], 4)
    take('ride1', ['MP'], 4)
    take('ride1Bell', ['F'], 3)
    take('crash1', ['P', 'FF'], 2)
    take('loTom', ['MP'], 3)
    take('hiTom', ['F'], 3)
    return [(DRUMKIT, 'LICENSE'), (DRUMKIT, 'README.md')] + [(DRUMKIT, f) for f in files]


def vcsl_files(folders, keep):
    tree = json.load(urllib.request.urlopen(VCSL_TREE, timeout=60))['tree']
    out = [(VCSL, 'LICENSE')]
    for x in tree:
        if x['type'] != 'blob' or 'Legacy' in x['path'] or not x['path'].endswith('.wav'):
            continue
        parts = x['path'].split('/')
        if any(f'/{folder}/' in x['path'] for folder in folders) and keep(parts[-1], x['path']):
            out.append((VCSL, x['path']))
    return out


def vsco_files(folder, keep):
    tree = json.load(urllib.request.urlopen(VSCO_TREE, timeout=60))['tree']
    out = [(VSCO, 'LICENSE')]
    for x in tree:
        if x['type'] == 'blob' and x['path'].startswith(folder + '/') and x['path'].endswith('.wav') and keep(x['path']):
            out.append((VSCO, x['path']))
    return out


SETS = {
    'drumkit': drumkit_files,
    # Added 18 Nov: brass for ska, flute for bossa, tenor sax for café jazz.
    'trumpet': lambda: vsco_files('Brass/Trumpet', lambda p: '/sus/' in p),
    'trombone': lambda: vsco_files('Brass/Tenor Trombone', lambda p: '/sus/' in p),
    'flute': lambda: vsco_files('Woodwinds/Flute', lambda p: '/susvib/' in p),
    'sax': lambda: vcsl_files(['Tenor Saxophone'], lambda name, path: '/Vibrato/' in path),
    # Added 19 Nov: more tune instruments, so the hook isn't always the same few sounds.
    'clarinet': lambda: vsco_files('Woodwinds/Clarinet', lambda p: '/susLong/' in p),
    'violin': lambda: vsco_files('Strings/Solo Violin', lambda p: '/Arco Vib/' in p),
    'harp': lambda: vcsl_files(['Concert Harp'], lambda name, path: name.endswith(('_mf1.wav', '_f1.wav'))),
    'glock': lambda: vcsl_files(['Glockenspiel'], lambda name, path: True),
    'harmonica': lambda: vcsl_files(['Harmonica-Hohner-Special20-C', 'Harmonica-Hohner-Special20-F'], lambda name, path: '/Sustains/Normal/' in path),
    'ocarina': lambda: vcsl_files(['Ocarina, Typical'], lambda name, path: '/Sustains/SusVib/' in path),
    'percussion': lambda: vcsl_files(
        ['Conga', 'Bongos', 'Claps', 'Shaker, Small', 'Shaker, Large', 'Tambourine 1', 'Cowbells', 'Claves', 'Cabasa',
         'Cajon', 'Agogo Bells', 'Guiro', 'Woodblock', 'Snare Drum, Modern 1'],
        lambda name, path: 'Roll' not in name and 'roll' not in name and 'Guiro_Fast' not in name
        and 'Guiro_Med' not in name and 'Guiro_Slow' not in name and 'taps' not in name),
    'upright': lambda: vcsl_files(['Upright Piano, Yamaha'], lambda name, path: '/Sustains/' in path and '_rr1' in name),
    'vibes': lambda: vcsl_files(['Vibraphone'], lambda name, path: '/Soft Mallets/' in path),
    'kalimba': lambda: vcsl_files(['Kalimba, Kenya'], lambda name, path: True),
    'marimba': lambda: vcsl_files(['Marimba'], lambda name, path: True),
}


def is_audio(path):
    with open(path, 'rb') as f:
        head = f.read(12)
    return head[:4] == b'fLaC' or (head[:4] == b'RIFF' and head[8:12] == b'WAVE')


def fetch(name):
    dest = os.path.join('.cache/downloads', name)
    os.makedirs(dest, exist_ok=True)
    files = SETS[name]()
    got = 0
    for base, path in files:
        target = os.path.join(dest, os.path.basename(path))
        if not os.path.exists(target):
            url = f'{base}/{urllib.parse.quote(path)}'
            with urllib.request.urlopen(url, timeout=120) as r, open(target, 'wb') as f:
                f.write(r.read())
        if target.endswith(('.wav', '.flac')) and not is_audio(target):
            os.remove(target)
            sys.exit(f'Not an audio file, removed: {path}')
        got += 1
    size = sum(os.path.getsize(os.path.join(dest, f)) for f in os.listdir(dest))
    print(f'{name}: {got} files, {size / 1e6:.1f} MB in {dest}')


if __name__ == '__main__':
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    for name in sys.argv[1:] or SETS:
        fetch(name)
