#!/usr/bin/env python3
"""Build browser-ready sample sets from the downloads in .cache/downloads (see tools/fetch-sounds.py).

For each set: map files to pitch (General MIDI numbers for drums), velocity layer and round-robin; find each attack;
trim and fade; resample to 48 kHz; encode Opus; and write public/sounds/<set>/manifest.json with the credit.

Levels: drum-kit files arrive normalised one by one, so their dynamics are restored with a gain per layer. Other sets
keep their recorded dynamics; each voice (one pitch of one instrument) is scaled so its loudest take peaks at −1 dBFS.
Usage: python3 -I tools/make-samples.py [set ...]
"""
import json, os, re, shutil, subprocess, sys
from collections import defaultdict
import numpy as np

RATE = 48000
NOTE_INDEX = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}


def midi(note, octave):
    return 12 * (int(octave) + 1) + NOTE_INDEX[note]


def entry(pitch, velocity, gain_db=None):
    return {'pitch': pitch, 'velocity': velocity, 'gainDb': gain_db}


# ---- Mappings: file name → entry, or None to skip ------------------------------------------------------------

DRUMKIT_LAYER = {'Ghost': (0.15, -20), 'P': (0.4, -10), 'MP': (0.6, -6), 'F': (0.8, -3), 'FF': (1.0, 0)}
DRUMKIT_VOICE = {
    'kick': 36, 'kick2': 35, 'snare': 38, 'snare2': 40, 'snareStick': 37, 'hihatClosed': 42, 'hihatFoot': 44,
    'hihatOpen': 46, 'hihatSemiOpen3': 92, 'ride1': 51, 'ride1Bell': 53, 'crash1': 49, 'loTom': 45, 'hiTom': 50,
}


def map_drumkit(name):
    m = re.fullmatch(r'(\w+?)_OH_(Ghost|P|MP|F|FF)_\d+\.flac', name)
    if not m or m.group(1) not in DRUMKIT_VOICE:
        return None
    velocity, gain = DRUMKIT_LAYER[m.group(2)]
    return entry(DRUMKIT_VOICE[m.group(1)], velocity, gain)


V = {'v1': 0.35, 'v2': 0.6, 'v3': 0.8, 'v4': 1.0}
DYN = {'pp': 0.2, 'p': 0.35, 'mp': 0.5, 'f': 0.8, 'fff': 1.0, 'ff': 1.0}
PERCUSSION_RULES = [
    # (pattern, pitch, velocity from match or fixed)
    (r'Quinto_HitN_(v\d)_rr\d_Sum', 63, None), (r'Quinto_HitFM1_(v\d)_rr\d_Sum', 62, None),
    (r'Conga_HitN_(v\d)_rr\d_Sum', 64, None), (r'Conga_HitFM_(v\d)_rr\d_Sum', 84, None),
    (r'Tumba_HitN_(v\d)_rr\d_Sum', 85, None), (r'Tumba_HitFM_(v\d)_rr\d_Sum', 86, None),
    (r'BongoH_Hit1_(v\d)_rr\d_Mid', 60, None), (r'BongoL_Hit1_(v\d)_rr\d_Mid', 61, None),
    (r'BongoH_HitMuted1_(v\d)_rr\d_Mid', 87, None), (r'BongoL_HitMuted2_(v\d)_rr\d_Mid', 88, None),
    (r'Clap_rr\d', 39, 0.8), (r'SoloClap_vl(\d)', 89, 'vl'),
    (r'Mid_ShakerHighFaster_Down_rr\d', 70, 0.8), (r'Mid_ShakerHighFaster_Up_rr\d', 70, 0.4),
    (r'Mid_ShakerLowFaster_Down_rr\d', 90, 0.8), (r'Mid_ShakerLowFaster_Up_rr\d', 90, 0.4),
    (r'Mid_ShakerDouble_Down_rr\d', 91, 0.8), (r'Mid_ShakerDouble_Up_rr\d', 91, 0.4),
    (r'Mid_Shaker_Slap_rr\d', 92, 0.8),
    (r'LShaker_Hit_rr\d_Mid', 93, 0.8), (r'LShaker_Shake1D_rr\d_Mid', 94, 0.8), (r'LShaker_Shake1U_rr\d_Mid', 94, 0.4),
    (r'Tamb1_Hit_(v\d)_rr\d_Mid', 54, None), (r'Tamb1_Shake_rr\d_Mid', 95, 0.7),
    (r'Cowbell1_Hit_(v\d)_rr\d_Mid', 56, None), (r'Cowbell2_Normal_(v\d)_rr\d_Mid', 101, None),
    (r'Claves1_Hit_(v\d)_rr\d_Mid', 75, None), (r'Claves2_Hit_(v\d)_rr\d_Mid', 102, None),
    (r'Cabasa1_Hit_rr\d_Mid', 69, 0.7), (r'Cabasa1_Rub_(v\d)_rr\d_Mid', 103, None),
    (r'Cajon_hit1_(pp|p|mp|f|fff)_rr\d', 96, 'dyn'), (r'Cajon_hit2_(pp|p|mp|f|fff)_rr\d', 97, 'dyn'),
    (r'Cajon_hit3_(pp|p|mp|f|fff)_rr\d', 98, 'dyn'),
    (r'Agogo_High_(v\d)_rr\d_Mid', 67, None), (r'Agogo_Low_(v\d)_rr\d_Mid', 68, None),
    (r'Guiro_Hit_rr\d_Mid', 73, 0.7),
    (r'wood_click_(pp|mp|f|ff)(?:_rr\d)?', 76, 'dyn'), (r'wood_click[23]_(?:mp|vl\d)', 77, 0.6),
    (r'Snare2_HitSN_v(\d)_rr\d_Mid', 38, 'v9'), (r'Snare2_HitNS_v(\d)_rr\d_Mid', 104, 'v9'),
    (r'Snare2_stick_v\d_rr\d_Mid', 37, 0.8),
]


def map_percussion(name):
    stem = name[:-4]
    for pattern, pitch, vel in PERCUSSION_RULES:
        m = re.fullmatch(pattern, stem)
        if not m:
            continue
        if vel is None:
            velocity = V[m.group(1)]
        elif vel == 'vl':
            velocity = int(m.group(1)) / 4
        elif vel == 'dyn':
            velocity = DYN[m.group(1)]
        elif vel == 'v9':
            velocity = round(int(m.group(1)) / 9, 2)
        else:
            velocity = vel
        return entry(pitch, velocity)
    return None


def map_upright(name):
    m = re.fullmatch(r'Upright1_Sus_([A-G]#?)(\d)_vl(\d)_rr1\.wav', name)
    return entry(midi(m.group(1), m.group(2)), {'1': 0.3, '2': 0.6, '3': 0.9}[m.group(3)]) if m else None


def map_vibes(name):
    m = re.fullmatch(r'Vibes_soft_([A-G]#?)(\d)_v(\d)_rr\d_Main\.wav', name)
    return entry(midi(m.group(1), m.group(2)), {'1': 0.4, '2': 0.8}[m.group(3)]) if m else None


def map_kalimba(name):
    m = re.fullmatch(r'Mbira6_Normal_MainSpirit_([A-G]#?)(\d)_k\d+_vl3_rr2\.wav', name)
    return entry(midi(m.group(1), m.group(2)), 0.8) if m else None


def map_marimba(name):
    m = re.fullmatch(r'Marimba_hit_Outrigger_([A-G]#?)(\d)_(soft|med|loud)_01\.wav', name)
    return entry(midi(m.group(1), m.group(2)), {'soft': 0.35, 'med': 0.65, 'loud': 0.95}[m.group(3)]) if m else None


def vsco_midi(note, octave):
    # VSCO and VCSL's wind samples name middle C 'C3' (one octave below scientific pitch); checked by ear and by
    # pitch detection when building (a trumpet's written A2 can't exist).
    return midi(note, int(octave) + 1)


def map_trumpet(name):
    m = re.fullmatch(r'Sum_SHTrumpet_sus_([A-G]#?)(\d)_v(\d)_rr1\.wav', name)
    return entry(vsco_midi(m.group(1), m.group(2)), {'1': 0.45, '2': 0.7, '3': 0.95}[m.group(3)]) if m else None


def map_trombone(name):
    m = re.fullmatch(r'tenortbn_sus_([A-G]#?)(\d)_v(\d)_1\.wav', name)
    return entry(vsco_midi(m.group(1), m.group(2)), {'1': 0.4, '2': 0.7, '3': 0.95}[m.group(3)]) if m else None


def map_flute(name):
    m = re.fullmatch(r'LDFlute_susvib_([A-G]#?)(\d)_v1_1\.wav', name)
    return entry(vsco_midi(m.group(1), m.group(2)), 0.7) if m else None


def map_sax(name):
    m = re.fullmatch(r'BrettTenor_Vib_Main_([A-G]#?)(\d)_var\d\.wav', name)
    return entry(vsco_midi(m.group(1), m.group(2)), 0.7) if m else None


def map_clarinet(name):
    m = re.fullmatch(r'DCClar_susLong_([A-G]#?)(\d)_v(\d)_rr1_sum\.wav', name)
    return entry(vsco_midi(m.group(1), m.group(2)), {'1': 0.4, '2': 0.7, '3': 0.95}[m.group(3)]) if m else None


def map_violin(name):
    # Named in scientific pitch (checked by pitch detection, 19 Nov), unlike the winds.
    m = re.fullmatch(r'LLVln_ArcoVib_([A-G]#?)(\d)_(p|f)\.wav', name)
    return entry(midi(m.group(1), m.group(2)), {'p': 0.5, 'f': 0.9}[m.group(3)]) if m else None


def map_harp(name):
    # Named in scientific pitch (checked by pitch detection, 19 Nov), unlike the winds.
    m = re.fullmatch(r'KSHarp_([A-G]#?)(\d)_(mf|f)1\.wav', name)
    return entry(midi(m.group(1), m.group(2)), {'mf': 0.6, 'f': 0.9}[m.group(3)]) if m else None


def map_glock(name):
    m = re.fullmatch(r'glock_(soft|medium|loud)_([A-G]#?)(\d)_\d+\.wav', name)
    return entry(vsco_midi(m.group(2), m.group(3)), {'soft': 0.35, 'medium': 0.65, 'loud': 0.95}[m.group(1)]) if m else None


def map_harmonica(name):
    m = re.fullmatch(r'Hohner-Special20(?:-F)?_Normal_([A-G]#?)(\d)\.wav', name)
    return entry(vsco_midi(m.group(1), m.group(2)), 0.7) if m else None


def map_ocarina(name):
    m = re.fullmatch(r'StdOcarina_SusVib_([A-G]#?)(\d)\.wav', name)
    return entry(vsco_midi(m.group(1), m.group(2)), 0.7) if m else None


CC0 = {'license': 'CC0-1.0', 'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/'}
VSCO = {'author': 'Versilian Studios (VSCO 2 Community Edition)', 'source': 'https://github.com/sgossner/VSCO-2-CE', **CC0}
VCSL = {'author': 'Versilian Studios and contributors (VCSL)', 'source': 'https://github.com/sgossner/VCSL', **CC0}

SETS = {
    'drumkit': {
        'name': 'Salamander Drumkit (subset)', 'author': 'Alexander Holm', 'license': 'CC-BY-SA-3.0',
        'licenseUrl': 'https://creativecommons.org/licenses/by-sa/3.0/',
        'source': 'https://github.com/studiorack/salamander-drumkit (from https://archive.org/details/SalamanderDrumkit)',
        'kind': 'kit', 'map': map_drumkit, 'seconds': 3.0, 'long': {49: 6.0, 51: 5.0, 53: 5.0, 46: 4.0}, 'bitrate': '128k',
        'levels': 'layer', 'chokes': {'42': [46, 92], '44': [46, 92]},
        'names': {'35': 'kick 2', '36': 'kick', '37': 'side stick', '38': 'snare', '40': 'snare 2', '42': 'closed hi-hat',
                  '44': 'pedal hi-hat', '45': 'low tom', '46': 'open hi-hat', '49': 'crash', '50': 'high tom', '51': 'ride',
                  '53': 'ride bell', '92': 'half-open hi-hat'},
    },
    'percussion': {
        'name': 'VCSL hand percussion (subset)', **VCSL, 'kind': 'kit', 'map': map_percussion, 'seconds': 2.5,
        'long': {95: 3.0, 94: 3.0, 103: 3.0}, 'bitrate': '128k', 'levels': 'voice',
        'names': {'37': 'snare side stick', '38': 'snare', '39': 'claps (group)', '54': 'tambourine', '56': 'cowbell',
                  '60': 'bongo high', '61': 'bongo low', '62': 'quinto muted', '63': 'quinto open', '64': 'conga open',
                  '67': 'agogo high', '68': 'agogo low', '69': 'cabasa', '70': 'shaker high', '73': 'guiro',
                  '75': 'claves', '76': 'woodblock high', '77': 'woodblock low', '84': 'conga muted', '85': 'tumba open',
                  '86': 'tumba muted', '87': 'bongo high muted', '88': 'bongo low muted', '89': 'single clap',
                  '90': 'shaker low', '91': 'shaker double', '92': 'shaker slap', '93': 'large shaker hit',
                  '94': 'large shaker shake', '95': 'tambourine shake', '96': 'cajon bass', '97': 'cajon slap',
                  '98': 'cajon tone', '101': 'cowbell 2', '102': 'claves 2', '103': 'cabasa rub', '104': 'snare, snares off'},
    },
    'upright': {'name': 'VCSL Yamaha upright piano (subset)', **VCSL, 'kind': 'pitched', 'map': map_upright,
                'seconds': 8.0, 'bitrate': '160k', 'levels': 'set'},
    'vibes': {'name': 'VCSL vibraphone, soft mallets', **VCSL, 'kind': 'pitched', 'map': map_vibes,
              'seconds': 6.0, 'bitrate': '160k', 'levels': 'set'},
    'kalimba': {'name': 'VCSL kalimba (Kenya)', **VCSL, 'kind': 'pitched', 'map': map_kalimba,
                'seconds': 4.0, 'bitrate': '160k', 'levels': 'set'},
    'trumpet': {'name': 'VSCO 2 CE trumpet, sustained', **VSCO, 'kind': 'pitched', 'map': map_trumpet,
                'seconds': 3.0, 'bitrate': '160k', 'levels': 'set'},
    'trombone': {'name': 'VSCO 2 CE tenor trombone, sustained', **VSCO, 'kind': 'pitched', 'map': map_trombone,
                 'seconds': 3.0, 'bitrate': '160k', 'levels': 'set'},
    'flute': {'name': 'VSCO 2 CE flute, sustained with vibrato', **VSCO, 'kind': 'pitched', 'map': map_flute,
              'seconds': 3.0, 'bitrate': '160k', 'levels': 'set'},
    'sax': {'name': 'VCSL tenor saxophone, with vibrato', **VCSL, 'kind': 'pitched', 'map': map_sax,
            'seconds': 3.0, 'bitrate': '160k', 'levels': 'set'},
    'clarinet': {'name': 'VSCO 2 CE clarinet, long sustains', **VSCO, 'kind': 'pitched', 'map': map_clarinet,
                 'seconds': 3.0, 'bitrate': '160k', 'levels': 'set'},
    'violin': {'name': 'VSCO 2 CE solo violin, arco with vibrato', **VSCO, 'kind': 'pitched', 'map': map_violin,
               'seconds': 3.0, 'bitrate': '160k', 'levels': 'set'},
    'harp': {'name': 'VCSL concert harp', **VCSL, 'kind': 'pitched', 'map': map_harp,
             'seconds': 5.0, 'bitrate': '160k', 'levels': 'set'},
    'glock': {'name': 'VCSL glockenspiel', **VCSL, 'kind': 'pitched', 'map': map_glock,
              'seconds': 3.0, 'bitrate': '160k', 'levels': 'set'},
    'harmonica': {'name': 'VCSL Hohner Special 20 harmonicas (C and F)', **VCSL, 'kind': 'pitched', 'map': map_harmonica,
                  'seconds': 3.0, 'bitrate': '160k', 'levels': 'set'},
    'ocarina': {'name': 'VCSL ocarina, with vibrato', **VCSL, 'kind': 'pitched', 'map': map_ocarina,
                'seconds': 3.0, 'bitrate': '160k', 'levels': 'set'},
    'marimba': {'name': 'VCSL marimba', **VCSL, 'kind': 'pitched', 'map': map_marimba,
                'seconds': 3.0, 'bitrate': '160k', 'levels': 'set'},
}


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype='<f4').reshape(-1, 2).copy()


def encode(data, path, bitrate):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-i', '-',
                    '-c:a', 'libopus', '-b:a', bitrate, '-vbr', 'on', path],
                   input=data.astype('<f4').tobytes(), check=True)


def build(set_name):
    spec = SETS[set_name]
    src = os.path.join('.cache/downloads', set_name)
    out = os.path.join('public/sounds', set_name)
    if not os.path.isdir(src):
        sys.exit(f'{src} not found: run tools/fetch-sounds.py {set_name}')
    if os.path.isdir(out):
        shutil.rmtree(out)
    os.makedirs(out)

    items = []
    for name in sorted(os.listdir(src)):
        if not name.endswith(('.wav', '.flac')):
            continue
        e = spec['map'](name)
        if e is None:
            continue
        data = decode(os.path.join(src, name))
        level = np.abs(data).max(axis=1)
        peak = level.max()
        # Drums: the first 2% of the peak, 1 ms before. Pitched: the audible attack at 10%, 3 ms before, because
        # low notes build up over several milliseconds above a faint noise floor.
        pitched = spec['kind'] == 'pitched'
        onset = int(np.argmax(level > peak * (0.1 if pitched else 0.02)))
        start = max(0, onset - int((0.003 if pitched else 0.001) * RATE))
        seconds = spec.get('long', {}).get(e['pitch'], spec['seconds'])
        data = data[start:start + int(seconds * RATE)]
        fade = min(len(data) // 3, int(0.25 * RATE))
        data[-fade:] *= (np.linspace(1, 0, fade) ** 2)[:, None]
        items.append({**e, 'source': name, 'data': data, 'peak': float(np.abs(data).max())})

    # Levels.
    if spec['levels'] == 'layer':
        for it in items:
            it['data'] = it['data'] / max(it['peak'], 1e-9) * 10 ** ((it['gainDb'] - 1) / 20)
    elif spec['levels'] == 'voice':
        loudest = defaultdict(float)
        for it in items:
            loudest[it['pitch']] = max(loudest[it['pitch']], it['peak'])
        for it in items:
            it['data'] = it['data'] / loudest[it['pitch']] * 10 ** (-1 / 20)
    else:
        loudest = max(it['peak'] for it in items)
        for it in items:
            it['data'] = it['data'] / loudest * 10 ** (-1 / 20)

    # Round-robin numbers within each pitch and velocity, then encode.
    counts = defaultdict(int)
    samples = []
    for it in sorted(items, key=lambda i: (i['pitch'], i['velocity'], i['source'])):
        key = (it['pitch'], it['velocity'])
        counts[key] += 1
        rr = counts[key]
        file = f"{it['pitch']}-v{round(it['velocity'] * 100)}-rr{rr}.ogg"
        encode(it['data'], os.path.join(out, file), spec['bitrate'])
        samples.append({'file': file, 'pitch': it['pitch'], 'velocity': it['velocity'], 'rr': rr, 'source': it['source']})

    manifest = {k: spec[k] for k in ('name', 'author', 'license', 'licenseUrl', 'source', 'kind') if k in spec}
    manifest['changes'] = 'Subset; trimmed to the attack; cut and faded; resampled to 48 kHz; levels set per ' + \
        {'layer': 'velocity layer', 'voice': 'voice', 'set': 'set'}[spec['levels']] + '; Opus.'
    if 'names' in spec:
        manifest['names'] = spec['names']
    if 'chokes' in spec:
        manifest['chokes'] = spec['chokes']
    manifest['samples'] = samples
    with open(os.path.join(out, 'manifest.json'), 'w') as f:
        json.dump(manifest, f, indent=1)
    lic = os.path.join(src, 'LICENSE')
    if os.path.exists(lic):
        shutil.copy(lic, os.path.join(out, f"LICENSE-{spec['license']}.txt"))
    size = sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out))
    voices = len({s['pitch'] for s in samples})
    print(f'{set_name}: {len(samples)} samples, {voices} voices, {size / 1e6:.1f} MB')


if __name__ == '__main__':
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    for name in sys.argv[1:] or SETS:
        build(name)
