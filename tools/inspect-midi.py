#!/usr/bin/env python3
"""Read a Standard MIDI File and summarise it: an independent check on Kumobeat's MIDI export (no shared code).

Usage: tools/inspect-midi.py file.mid [--json]
"""
import json, struct, sys


def vlq(data, p):
    v = 0
    while True:
        b = data[p]
        p += 1
        v = (v << 7) | (b & 0x7F)
        if not b & 0x80:
            return v, p


def read(path):
    data = open(path, 'rb').read()
    assert data[:4] == b'MThd', 'not a MIDI file'
    length, fmt, count, division = struct.unpack('>IHHH', data[4:14])
    p = 8 + length
    tracks = []
    for _ in range(count):
        assert data[p:p + 4] == b'MTrk', f'expected a track at byte {p}'
        (size,) = struct.unpack('>I', data[p + 4:p + 8])
        p += 8
        end = p + size
        tick = 0
        status = None
        t = {'name': None, 'notes': [], 'cc': {}, 'program': None, 'channels': set(), 'tempo': [], 'markers': [],
             'meter': None, 'key': None, 'open': {}, 'end': 0, 'overlaps': 0}
        while p < end:
            delta, p = vlq(data, p)
            tick += delta
            if data[p] & 0x80:
                status = data[p]
                p += 1
            if status == 0xFF:
                kind = data[p]
                ln, p = vlq(data, p + 1)
                body = data[p:p + ln]
                p += ln
                if kind == 0x03:
                    t['name'] = body.decode('utf-8', 'replace')
                elif kind == 0x51:
                    t['tempo'].append((tick, round(60_000_000 / int.from_bytes(body, 'big'), 3)))
                elif kind == 0x58:
                    t['meter'] = (body[0], 2 ** body[1])
                elif kind == 0x59:
                    t['key'] = (int.from_bytes(body[:1], 'big', signed=True), 'minor' if body[1] else 'major')
                elif kind == 0x06:
                    t['markers'].append((tick, body.decode('utf-8', 'replace')))
                elif kind == 0x2F:
                    t['end'] = tick
            elif status in (0xF0, 0xF7):
                ln, p = vlq(data, p)
                p += ln
            else:
                kind, ch = status & 0xF0, status & 0x0F
                t['channels'].add(ch + 1)
                if kind in (0xC0, 0xD0):
                    if kind == 0xC0:
                        t['program'] = data[p]
                    p += 1
                    continue
                a, b = data[p], data[p + 1]
                p += 2
                if kind == 0x90 and b > 0:
                    if a in t['open']:
                        t['overlaps'] += 1
                    t['open'][a] = (tick, b)
                elif kind == 0x80 or (kind == 0x90 and b == 0):
                    if a in t['open']:
                        start, vel = t['open'].pop(a)
                        t['notes'].append((start, tick - start, a, vel))
                elif kind == 0xB0:
                    t['cc'].setdefault(a, []).append((tick, b))
        t['unclosed'] = len(t.pop('open'))
        t['channels'] = sorted(t['channels'])
        tracks.append(t)
        p = end
    return {'format': fmt, 'division': division, 'tracks': tracks}


def summary(m):
    out = {'format': m['format'], 'ppq': m['division'], 'tracks': []}
    for t in m['tracks']:
        s = {'name': t['name'], 'channels': t['channels'], 'program': t['program'], 'notes': len(t['notes']),
             'unclosed_notes': t['unclosed'], 'overlapping_notes': t['overlaps'], 'end_tick': t['end']}
        if t['notes']:
            s['pitches'] = sorted({n[2] for n in t['notes']})
            s['velocity_range'] = [min(n[3] for n in t['notes']), max(n[3] for n in t['notes'])]
            s['off_grid_notes'] = sum(1 for n in t['notes'] if n[0] % (m['division'] // 4))
        if t['cc']:
            s['controllers'] = {str(k): len(v) for k, v in t['cc'].items()}
        for k in ('tempo', 'markers', 'meter', 'key'):
            if t[k]:
                s[k] = t[k]
        out['tracks'].append(s)
    return out


if __name__ == '__main__':
    m = read(sys.argv[1])
    print(json.dumps(summary(m), indent=1, default=list))
