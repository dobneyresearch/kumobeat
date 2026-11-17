import { describe, expect, it } from 'vitest';
import { constant } from '../../src/core/curves.ts';
import { fromJson, migrate, playerRng, ProjectError, rerollPlayer, toJson, type Project } from '../../src/core/project.ts';

const project: Project = {
  version: 1,
  name: 'Night bus',
  seed: 20261117,
  tracks: [
    {
      id: 't1',
      family: 'euro-house',
      seed: 41,
      key: { tonic: 'A', mode: 'minor' },
      tempo: [{ tick: 0, bpm: 122 }],
      sections: [
        { id: 'intro', template: 'intro', bars: 8, meter: [4, 4], seed: 1 },
        { id: 'drop', template: 'drop', bars: 16, meter: [4, 4], seed: 4 },
      ],
      players: [
        { id: 'drums', type: 'drums.house', role: 'drums', seed: 11, locked: false, params: { swing: 0.54 } },
        { id: 'bass', type: 'bass.sub', role: 'bass', seed: 12, locked: true, params: {} },
        { id: 'hook', type: 'hook.riff', role: 'hook', seed: 14, locked: false, params: {} },
      ],
      material: [],
    },
  ],
  intent: { layers: [{ id: 'family', source: 'family', blend: 'base', curves: { energy: constant(0.5) } }] },
};

const draws = (p: Project, player: number, section = 0) =>
  [1, 2, 3].map(() => playerRng(p, p.tracks[0]!, p.tracks[0]!.sections[section]!, p.tracks[0]!.players[player]!).next());

describe('project', () => {
  it('saves and opens unchanged', () => {
    expect(fromJson(toJson(project))).toEqual(project);
  });

  it('gives each player in each section its own reproducible random stream', () => {
    expect(draws(project, 0)).toEqual(draws(project, 0));
    expect(draws(project, 0)).not.toEqual(draws(project, 2));
    expect(draws(project, 0, 0)).not.toEqual(draws(project, 0, 1));
  });

  it('re-rolling one player changes only that player', () => {
    const rolled = rerollPlayer(project, 't1', 'hook');
    expect(draws(rolled, 2)).not.toEqual(draws(project, 2));
    expect(draws(rolled, 0)).toEqual(draws(project, 0));
    expect(draws(rolled, 1)).toEqual(draws(project, 1));
    // Re-rolls are reproducible.
    expect(rerollPlayer(project, 't1', 'hook')).toEqual(rolled);
  });

  it('never re-rolls a locked player', () => {
    expect(rerollPlayer(project, 't1', 'bass')).toEqual(project);
  });

  it('refuses files it cannot read, saying why', () => {
    expect(() => migrate(null)).toThrow(ProjectError);
    expect(() => migrate({ seed: 1, tracks: [] })).toThrow(/no version/);
    expect(() => migrate({ ...project, version: 99 })).toThrow(/newer Kumobeat/);
    expect(() => migrate({ version: 1, tracks: [{ id: 'x' }], seed: 1 })).toThrow(/incomplete/);
  });
});
