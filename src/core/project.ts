// The project: a JSON-serialisable description that rebuilds a song exactly. Seeds live at every level (project,
// track, section, player), so re-rolling one player changes only that player. Previews, caches and playback state
// never belong here.

import type { IntentLayer } from './intent.ts';
import { makeRng, type Rng } from './rng.ts';
import type { TempoPoint } from './time.ts';

export const PROJECT_VERSION = 1;

/** 'backing': backing singers (harmonies, counter-melodies, oohs, echoes). 'accents': punches and answering fills. */
export type Role = 'drums' | 'bass' | 'chords' | 'hook' | 'texture' | 'backing' | 'accents';

export interface PlayerSpec {
  id: string;
  /** The player implementation, e.g. 'drums.house'. */
  type: string;
  role: Role;
  seed: number;
  /** Locked players keep exactly what they play; unlocked ones regenerate when their inputs change. */
  locked: boolean;
  params: Record<string, number | string | boolean>;
}

export interface SectionSpec {
  id: string;
  /** Template from the family, e.g. 'intro', 'groove', 'build', 'drop'. */
  template: string;
  bars: number;
  meter: [number, number];
  seed: number;
}

export interface TrackSpec {
  id: string;
  family: string;
  seed: number;
  key: { tonic: string; mode: string };
  tempo: TempoPoint[];
  sections: SectionSpec[];
  players: PlayerSpec[];
  /** Material the user made or kept (locked patterns, "that bit!" hooks, later chops and gestures): never regenerated. */
  material: unknown[];
}

export interface Project {
  version: number;
  name: string;
  seed: number;
  tracks: TrackSpec[];
  intent: { layers: IntentLayer[] };
}

/**
 * The random stream for one player in one section. It depends only on the seeds along its path, so re-rolling a
 * player (a new player seed) or a section leaves every other stream as it was.
 */
export function playerRng(project: Project, track: TrackSpec, section: SectionSpec, player: PlayerSpec, purpose = ''): Rng {
  return makeRng(project.seed, `${track.seed}/${section.seed}/${player.seed}/${player.id}/${purpose}`);
}

/** A fresh seed for a re-roll, drawn from the old one, so a sequence of re-rolls is reproducible too. */
export function nextSeed(seed: number): number {
  return Math.floor(makeRng(seed, 'reroll').next() * 2 ** 31);
}

export function rerollPlayer(project: Project, trackId: string, playerId: string): Project {
  return {
    ...project,
    tracks: project.tracks.map((t) =>
      t.id !== trackId
        ? t
        : { ...t, players: t.players.map((p) => (p.id === playerId && !p.locked ? { ...p, seed: nextSeed(p.seed) } : p)) },
    ),
  };
}

export class ProjectError extends Error {}

/** Check a parsed project and bring older versions up to date. Throws ProjectError with a readable reason. */
export function migrate(input: unknown): Project {
  if (typeof input !== 'object' || input === null) throw new ProjectError('Not a Kumobeat project');
  const p = input as Partial<Project>;
  if (typeof p.version !== 'number') throw new ProjectError('The project has no version');
  if (p.version > PROJECT_VERSION) {
    throw new ProjectError(`This project was made by a newer Kumobeat (version ${p.version}); this one reads up to ${PROJECT_VERSION}`);
  }
  // Version 1 is the first; later migrations go here, one step at a time.
  if (!Array.isArray(p.tracks) || typeof p.seed !== 'number') throw new ProjectError('The project is missing its tracks or seed');
  for (const t of p.tracks) {
    if (!Array.isArray(t.sections) || !Array.isArray(t.players)) throw new ProjectError(`Track ${t.id} is incomplete`);
  }
  return { name: 'Untitled', intent: { layers: [] }, ...p } as Project;
}

export const toJson = (project: Project) => JSON.stringify(project, null, 1);
export const fromJson = (text: string) => migrate(JSON.parse(text));
