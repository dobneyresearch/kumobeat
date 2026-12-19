// Kumobeat, the toy: it plays, you steer and respond. Every press lands on the next bar line and shows on the
// timeline at once (show the future); every response is remembered for the taste model.

import { electricSource } from './sound/instruments/guitar.ts';
import { beatLikeness, byBeat } from './compose/beats.ts';
import { shareAt } from './families/verse.ts';
import { canInterleave, FUSION_WAY, GUEST_MODES, type GuestMode } from './compose/guest.ts';
import { tooFewCores, tooSlow } from './app/slow.ts';
import { setThrift, trouble } from './sound/instruments/loading.ts';
import { setDecodeRate } from './sound/instruments/sampler.ts';
import { voiceSource, voiceTone } from './sound/instruments/voice.ts';
import { lyricTone } from './compose/words.ts';
import { applyStyleTrials } from './families/trials.ts';
import { perf, report as perfReport, timed, watch as watchPerf } from './engine/perf.ts';
import { AHEAD as RENDER_AHEAD } from './engine/ahead.ts';
import { BAR, LivePlayer, type Manoeuvre, type Piece, type Steering } from './engine/live.ts';
import { compose, type Composition } from './compose/compose.ts';
import { describeRound, ordinal } from './ui/rounds.ts';
import { fullHook } from './compose/players.ts';
import { BEAT, type Phase } from './engine/build-drop.ts';
import { FAMILIES, family as getFamily } from './families/index.ts';
import { library, respond, responses, forgetTaste, tasteResponses, withdraw, type ResponseKind } from './app/store.ts';
import { getAuto, pieces, putAuto, putPiece, removePiece } from './app/pieces.ts';
import { checkSaved, fileName, FORMAT, fromFile, MOST_BYTES, SAVED_VERSION, SavedError, toFile, type SavedPiece } from './app/saved.ts';
import { DialSearch, type At } from './app/search.ts';
import { heardSoFar, HEARD_SECONDS, newcomerPlaylist } from './app/newcomer.ts';
import { History } from './core/history.ts';
import { exportPiece, TARGETS } from './export/export.ts';
import { LANES, laneOf, StepGridView, type GridBar, type Lane } from './ui/stepgrid.ts';
import { describe as describeTaste, learn } from './app/taste.ts';
import { proposePiece, proposeStyle } from './app/propose.ts';
import { REACTIONS, REACTION_ORDER, badgeSvg, type Reaction } from './ui/reactions.ts';
import { PPQ } from './core/time.ts';
import type { Mode as ScaleMode } from './theory/scales.ts';
import { Elements } from './ui/elements.ts';
import { knobFace, makeTurnable } from './ui/turning.ts';
import { BALANCE } from './app/balance.ts';
import { settingsReport } from './app/settings-report.ts';
import { learning, playAround } from './app/learning.ts';
import { allLearned, describeMix, dialWords, forgetDial, forgetDials, forgetMix, learnDials, learnedDials, VARIATION, type Dials, type MixGroup, learnedMix, learnMix, mixAfter, toTrim, TRIM_RANGE, TRIM_STEP } from './app/mix.ts';
import { sessionsAlive } from './sound/session.ts';
import { WRITTEN, type TuneBounds } from './compose/range.ts';
import { ORGANIC_LEADS, ORGANIC_ONLY, STYLE_HOOKS, LOW_SINGER, leadRangeFor, loadSetsFor, hookFor, soundFor } from './app/route.ts';
import { forgetRejections, mostRejected, pickAvoiding, reject, rejections, unreject, rejectionWeight, type Rejected } from './app/rejections.ts';
import { makeRng } from './core/rng.ts';
import { blendTonic } from './compose/plan.ts';
import { SCENES, SCENE_ORDER, detourFrom, setSceneWelcome, type Scene } from './compose/scenery.ts';
import type { Group, SoundOptions, Trims } from './sound/session.ts';
import { drawTimeline } from './ui/timeline.ts';
import { AHEAD, drawRoad, type RoadBar, type RoadSign } from './ui/road.ts';
import { Dial } from './ui/dials.ts';
import { lookOf } from './ui/looks.ts';
import { ColourMap, type MapPlace } from './ui/colourmap.ts';
import { Recorder, type Recording } from './export/recorder.ts';
import { NoiseMapView } from './ui/noisemap.ts';
import { NOISE_MAP, noiseMapChanged, onNoiseMapChange } from './core/noisemap.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

const MODE_NAMES: Record<string, string> = {
  ionian: 'major',
  aeolian: 'minor',
  dorian: 'dorian',
  phrygian: 'phrygian',
  mixolydian: 'mixolydian',
  lydian: 'lydian',
  locrian: 'locrian',
  harmonicMinor: 'harmonic minor',
  melodicMinor: 'melodic minor',
};
const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const SECTION_NAMES: Record<string, string> = {
  intro: 'Intro',
  groove: 'Groove',
  build: 'Build',
  drop: 'Drop',
  break: 'Break',
  outro: 'Outro',
  verse: 'Verse',
  pre: 'Pre-chorus',
  chorus: 'Chorus',
  hook: 'Hook',
  bridge: 'Middle eight',
  strip: 'Breakdown',
  drumbreak: 'Drum break',
};

let ctx: AudioContext | null = null;
/** What changes are counted from (see rebase), and the wait for one to settle. */
let baseline: Settings;
let settling = 0;
/** When the music was paused (performance.now), or null: see hold. */
let heldAt: number | null = null;
/** The time the tracks are timed by: it stands still while the music is paused. */
const trackClock = () => heldAt ?? performance.now();
/** The saved piece opened, while it is the one playing: its notes are its own. */
let opened: SavedPiece | null = null;
/** An opened piece's singer and range, until they are changed (the listener's own choices are left alone). */
let pieceVoice: { seed: number; singer?: Singers; leadRange?: number } | null = null;
let player: LivePlayer | null = null;
let recorder: Recorder | null = null;
/** The stage shows the road (step 26) or the timeline. */
type View = 'road' | 'timeline';
let view: View = 'road';
try {
  if (localStorage.getItem('kumobeat.view') === 'timeline') view = 'timeline';
} catch {
  // The road, then.
}

let recordingSince = 0;
const recordings: Recording[] = [];
/** The styles skipped with Change it this visit: greyed on the road; Surprise me won't pick them. */
const skippedStyles = new Set<string>();
/** When each style was skipped with Change it, so choosing it again soon takes the skip back. */
const skippedAt = new Map<string, number>();
/** The parts paused (see pausePart). */
const pausedParts = new Set<Group>();
/**
 * The playlist (24 Nov, the author: "select/deselect the styles they want on their 'playlist'"): the styles left off it,
 * which Surprise me and the DJ set never choose (they can still be played by choosing them). Kept.
 */
const offPlaylist = new Set<string>();
try {
  for (const id of JSON.parse(localStorage.getItem('kumobeat.offPlaylist') ?? '[]') as string[]) offPlaylist.add(id);
} catch {
  // All of them, then.
}
/** The style groups folded open or away by the listener on the drive (left alone, the one playing is open). */
const openGroups = new Map<string, boolean>();
/** The styles on it (null: all of them, or none, which is taken as all). */
const playlistNow = (): Set<string> | null => {
  const on = Object.keys(FAMILIES).filter((id) => !offPlaylist.has(id));
  return on.length === 0 || on.length === Object.keys(FAMILIES).length ? null : new Set(on);
};
let familyId = 'euro-pop';
let seed = newSeed();
/** Changes asked for and not yet reached, shown on the timeline. */
let pending: { tick: number; text: string }[] = [];
let build: { buildFrom: number; drop: number } | null = null;
/** Reactions in the heard run, for the badges on the timeline. */
let marks: { tick: number; reaction: Reaction }[] = [];
/** A short message under the timeline, saying what a press just did. */
let notice: { text: string; until: number } | null = null;

function say(text: string, ms = 3500): void {
  notice = { text, until: performance.now() + ms };
}

function newSeed(): number {
  // The seed picks the piece; choosing it at random is the one place randomness isn't from the composer.
  return 1 + Math.floor(Math.random() * 99999);
}

/** The key a piece was given so it blends with the one before it (for that piece only). */
let pieceTonic: { seed: number; tonic: number } | null = null;

/** A tune instrument chosen by Ugh, for the piece it was chosen in only. */
let pieceHook: { seed: number; hook: SoundOptions['hook'] } | null = null;

/**
 * The lead dial (24 Nov, the author: "I still get caught by the lead not quite working for me at times"): Style (the
 * style's own choice), Piano, Vocal, Guitar (the style's guitarist: electric, acoustic or nylon as it suits), Random.
 * Change moves it on; it stays where it's left, for every piece after, until it's moved again.
 */
const LEAD_MODES = ['style', 'piano', 'voice', 'guitar', 'random'] as const;
type LeadMode = (typeof LEAD_MODES)[number];
const LEAD_MODE_NAMES: Record<LeadMode, string> = { style: 'Auto', piano: 'Piano', voice: 'Vocal', guitar: 'Guitar', random: 'Random' };
let leadMode: LeadMode = 'style';
/**
 * Fix (27 Nov, the author: "when changing the lead, the next song also plays with the changed lead. If we could add a 'fix' tickbox on
 * the lead changer so that it will only stick if the 'fix' is checked, but otherwise would continue on Auto"): unticked, a lead turned
 * to plays for this track, and the next starts on Auto.
 */
let leadFixed = false;
try {
  leadFixed = localStorage.getItem('kumobeat.leadFixed') === '1';
  const saved = localStorage.getItem('kumobeat.leadMode') as LeadMode | null;
  if (leadFixed && saved && LEAD_MODES.includes(saved)) leadMode = saved;
} catch {
  // The style's own, then.
}
/** The last lead turned away from (a rejection), so turning straight back takes it back: trying things isn't disliking (27 Nov). */
let leadTried: { from: LeadMode; value: string; style: string; at: number } | null = null;
/**
 * Who sings (24 Nov): the style's own singer (low for the styles mostly sung by men) until Vocal is clicked again,
 * which swaps to the other and is kept.
 */
type Singers = 'high' | 'low' | 'both';
let singerChoice: Singers | null = null;
try {
  const saved = localStorage.getItem('kumobeat.singer');
  // (Kept between visits only with the lead fixed, 27 Nov.)
  if (localStorage.getItem('kumobeat.leadFixed') === '1' && (saved === 'high' || saved === 'low' || saved === 'both')) singerChoice = saved;
} catch {
  // The style's own, then.
}
/** Who sings what is heard (not the style coming next, which the label had shown through a blend). */
const singerNow = (): Singers => (pieceVoice?.seed === seed ? pieceVoice.singer : singerChoice) ?? (LOW_SINGER.includes((player?.playing ? player.position()?.segment.piece.family.id : undefined) ?? familyId) ? 'low' : 'high');
const SINGER_NAMES = { high: 'high', low: 'low', both: 'pair' } as const;
/** Vocal clicked again goes round them. */
const SINGER_AFTER = { low: 'high', high: 'both', both: 'low' } as const;

/** The lead the dial asks for in this piece (undefined: the style's own). Random is one pick a piece, held. */
function leadFromDial(): SoundOptions['hook'] | undefined {
  if (leadMode === 'piano' || leadMode === 'voice' || leadMode === 'guitar') return leadMode;
  if (leadMode !== 'random') return undefined;
  const family = getFamily(familyId);
  const own = hookFor(family, seed);
  const pool = HOOK_SOUNDS.filter((h) => h !== own && (!ORGANIC_ONLY(family.group, family.id) || ORGANIC_LEADS.includes(h)));
  const rng = makeRng(seed, 'lead/random');
  return pickAvoiding(pool, 'lead', familyId, () => rng.next()) ?? own;
}
const LEAD_MODE_TITLES: Record<LeadMode, string> = {
  style: "The style's own choice of lead",
  piano: 'The piano plays the tune, in every style',
  voice: 'A singer sings the tune, in every style',
  guitar: "The guitar plays the tune: the style's guitarist, electric, acoustic or nylon as it suits",
  random: 'Something different each piece',
};
const LEAD_SWEEP = 240;
/** Where a mode is on the knob, degrees from the top. */
const LEAD_AT = (m: LeadMode) => -LEAD_SWEEP / 2 + (LEAD_SWEEP * LEAD_MODES.indexOf(m)) / (LEAD_MODES.length - 1);
const leadKnob = knobFace(58, LEAD_SWEEP, LEAD_MODES.length);
function showLeadMode(): void {
  leadKnob.point(LEAD_MODES.indexOf(leadMode) / (LEAD_MODES.length - 1));
  const turnable = document.querySelector('#lead-knob');
  turnable?.setAttribute('aria-valuenow', String(LEAD_MODES.indexOf(leadMode)));
  turnable?.setAttribute('aria-valuetext', LEAD_MODE_NAMES[leadMode]);
  // (Just Vocal when it is the style's own singer; the singer named only when the listener has chosen another, 27 Nov.)
  const named = (m: LeadMode) => (m === 'voice' && leadMode === 'voice' && singerChoice ? `Vocal · ${SINGER_NAMES[singerNow()]}` : LEAD_MODE_NAMES[m]);
  const now = document.querySelector<HTMLElement>('#lead-now');
  if (now) now.textContent = named(leadMode);
  const box = document.querySelector<HTMLElement>('#lead-dial');
  if (!box) return;
  box.innerHTML = '';
  for (const m of LEAD_MODES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'knob-label';
    // (Round the knob, from the lower left over the top to the lower right.)
    const a = ((LEAD_AT(m) - 90) * Math.PI) / 180;
    b.style.left = `${(50 + 42 * Math.cos(a)).toFixed(1)}%`;
    b.style.top = `${(54 + 47 * Math.sin(a)).toFixed(1)}%`;
    b.dataset.lead = m;
    b.textContent = LEAD_MODE_NAMES[m][0]!;
    b.setAttribute('aria-label', named(m));
    b.title = `${LEAD_MODE_NAMES[m]}: ${LEAD_MODE_TITLES[m]}`;
    if (m === 'voice' && leadMode === 'voice') b.title = `${LEAD_MODE_TITLES[m]}. Click again for ${SINGER_AFTER[singerNow()] === 'both' ? 'the two together' : `the ${SINGER_AFTER[singerNow()]} singer`}`;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(m === leadMode));
    b.addEventListener('click', () => void setLeadMode(m));
    box.append(b);
  }
}

/** The dial set (a chip, or Change moving it on): kept, shown, and heard from the next bar if playing. */
async function setLeadMode(m: LeadMode): Promise<void> {
  if (m === leadMode && m === 'voice') return swapSinger();
  if (m === leadMode) return;
  const family = getFamily(familyId);
  const current = steering().hook ?? hookFor(family, seed);
  // Leaving the style's own or a random pick is a rejection of it; the fixed settings (piano, vocal, guitar) aren't.
  // Turned straight back (within a minute, the same track): only trying, so the rejection is taken back.
  if (leadTried && leadTried.from === m && leadTried.style === familyId && performance.now() - leadTried.at < 60000) {
    unreject('lead', leadTried.value, leadTried.style);
    leadTried = null;
  } else if (player?.playing && (leadMode === 'style' || leadMode === 'random')) {
    reject('lead', current, familyId);
    leadTried = { from: leadMode, value: current, style: familyId, at: performance.now() };
  }
  leadMode = m;
  try {
    localStorage.setItem('kumobeat.leadMode', leadMode);
  } catch {
    // Remembered for this visit only.
  }
  showLeadMode();
  // The dial takes over from a one-off choice; the listener's own under Advanced is left alone.
  pieceHook = null;
  if (!player?.playing) return;
  const hook = steering().hook ?? hookFor(family, seed);
  const tick = await player.steer(steering());
  mark(tick, 'LEAD');
  say(`Lead: ${LEAD_MODE_NAMES[leadMode]} (${HOOK_NAMES[hook]}), from the next bar${leadFixed || leadMode === 'style' ? ' and for the pieces after' : '; the next track starts on Auto (tick Fix to keep it)'}${$<HTMLSelectElement>('#hook').value ? ' (your choice under Advanced still wins)' : ''}.`, 5000);
  showTaste();
}

/**
 * The lead's range (24 Nov, the author: "a slider for lead 'range' from 'pop' to 'opera/instrumental'"): null is each
 * style's own, shown on the slider; moved, it stays where it's put until Style is pressed.
 */
let leadRange: number | null = null;
try {
  // (Kept for every style, until 25 Nov.)
  localStorage.removeItem('kumobeat.leadRange');
} catch {
  // Nothing to clear.
}
/** The range asked for: the dial's, or what has been learned of the listener's for this style; null, the style's own. */
const rangeNow = (): number | null => leadRange ?? learnedDials(familyId).range ?? null;
/** Where a kept piece's tune sits, for that piece only. */
let pieceTune: { seed: number; tune: TuneBounds; mode?: ScaleMode } | null = null;

function showLeadRange(): void {
  const at = (pieceVoice?.seed === seed ? pieceVoice.leadRange : rangeNow()) ?? leadRangeFor(getFamily(familyId));
  $<HTMLInputElement>('#lead-range').value = String(at);
  $<HTMLButtonElement>('#lead-range-style').setAttribute('aria-pressed', String(leadRange === null));
}

async function setLeadRange(r: number | null): Promise<void> {
  leadRange = r;
  if (pieceVoice) {
    delete pieceVoice.leadRange;
    if (r !== null) pieceVoice.leadRange = r;
  }
  showLeadRange();
  const where = r === null ? 'where the style starts' : r < 0.3 ? 'pop' : r < 0.7 ? 'in between' : 'opera / instrumental';
  if (!player?.playing) return say(`The lead's range: ${where}.`, 4000);
  const sung = (steering().hook ?? hookFor(getFamily(familyId), seed)) === 'voice';
  await player.steer(steering());
  say(`The lead's range: ${where}. ${sung ? 'The singer changes from the next bar, the tune' : 'The tune changes'} from the next track.`, 5000);
}
{
  // The lead's knob: five places, clicking from one to the next as it is turned.
  const el = $('#lead-knob');
  el.append(leadKnob.svg);
  let turning = LEAD_MODES.indexOf(leadMode) / (LEAD_MODES.length - 1);
  makeTurnable(el, {
    get: () => LEAD_MODES.indexOf(leadMode) / (LEAD_MODES.length - 1),
    set: (v) => {
      turning = v;
      const m = LEAD_MODES[Math.round(turning * (LEAD_MODES.length - 1))]!;
      if (m !== leadMode) void setLeadMode(m);
    },
    sweep: LEAD_SWEEP,
    step: 1 / (LEAD_MODES.length - 1),
  });
}
{
  // Fix: the lead kept for the tracks after (27 Nov).
  const fix = $<HTMLInputElement>('#lead-fix');
  fix.checked = leadFixed;
  fix.addEventListener('change', () => {
    leadFixed = fix.checked;
    try {
      localStorage.setItem('kumobeat.leadFixed', leadFixed ? '1' : '0');
      localStorage.setItem('kumobeat.leadMode', leadMode);
      if (singerChoice) localStorage.setItem('kumobeat.singer', singerChoice);
    } catch {
      // For this visit.
    }
    say(leadFixed ? `Lead fixed: ${LEAD_MODE_NAMES[leadMode]} for the tracks after too.` : 'Lead not fixed: each new track starts on Auto.', 4000);
  });
}
$<HTMLInputElement>('#lead-range').addEventListener('change', (e) => void setLeadRange(Number((e.target as HTMLInputElement).value)));
$<HTMLButtonElement>('#lead-range-style').addEventListener('click', () => {
  // (Back to where the style starts; pressed there, what has been learned of it is let go, for the style's own.)
  if (leadRange === null && learnedDials(familyId).range !== undefined) forgetDial(familyId, 'range');
  void setLeadRange(null);
});

/** Vocal clicked again: the other singer, kept for the pieces after. */
async function swapSinger(): Promise<void> {
  singerChoice = SINGER_AFTER[singerNow()];
  if (pieceVoice) pieceVoice.singer = singerChoice;
  try {
    localStorage.setItem('kumobeat.singer', singerChoice);
  } catch {
    // Remembered for this visit only.
  }
  showLeadMode();
  if (!player?.playing) return;
  const tick = await player.steer(steering());
  mark(tick, 'SINGER');
  say(`${singerChoice === 'both' ? 'The two singers together' : `The ${singerChoice} singer`}, from the next bar${leadFixed ? ' and for the pieces after' : '; the next track goes back to the style’s own (tick Fix to keep it)'}.`, 5000);
}

function steering(): Steering {
  const follow = $<HTMLInputElement>('#follow').checked;
  return {
    energy: follow ? null : Number($<HTMLInputElement>('#energy').value),
    mood: Number($<HTMLInputElement>('#mood').value),
    variation: Number($<HTMLInputElement>('#variation').value),
    hook: (($<HTMLSelectElement>('#hook').value || undefined) as SoundOptions['hook'] | undefined) ?? (pieceHook?.seed === seed ? pieceHook.hook : leadFromDial()),
    evolve: Number($<HTMLInputElement>('#evolve').value),
    richness: Number($<HTMLInputElement>('#richness').value),
    element: Number($<HTMLInputElement>('#element').value),
    words: wordsSetting(),
    ...singingSetting(),
    learned: $<HTMLSelectElement>('#learned').value === 'learned',
    ...(pieceVoice?.seed === seed ? { ...(pieceVoice.singer ? { singer: pieceVoice.singer } : {}), ...(pieceVoice.leadRange !== undefined ? { leadRange: pieceVoice.leadRange } : {}) } : { ...(singerChoice ? { singer: singerChoice } : {}), ...(rangeNow() !== null ? { leadRange: rangeNow()! } : {}) }),
    ...(pieceTune?.seed === seed ? { tune: pieceTune.tune, ...(pieceTune.mode ? { mode: pieceTune.mode } : {}) } : {}),
    ...(pieceTonic?.seed === seed ? { tonic: pieceTonic.tonic } : {}),
    ...partsNow(),
    // A track made from a picture (1 Dec): its tempo, its looseness, a second style taking turns, its grain on the noise map.
    ...(pieceScene?.seed === seed ? pieceScene.steer : {}),
  };
}

/** What a picture asked for (the photo page's link), for the first track in its style; then that track's. */
let photoAsk: { style: string; steer: Partial<Pick<Steering, 'tempoAt' | 'guest' | 'guestMode' | 'grain' | 'variation'>> } | null = null;
let pieceScene: { seed: number; steer: Partial<Pick<Steering, 'tempoAt' | 'guest' | 'guestMode' | 'grain' | 'variation'>> } | null = null;

/** Singing without words, where that is chosen: oohs and aahs alone, or scat. */
function singingSetting(): Pick<Steering, 'singing'> {
  const v = $<HTMLSelectElement>('#words').value;
  return v === 'none' || v === 'scat' ? { singing: v } : {};
}

/** The chorus words: off, Latin plain (without the singer's bends), or Latin sung (22 Nov). */
function wordsSetting(): boolean | 'plain' {
  const v = $<HTMLSelectElement>('#words').value;
  return v === 'plain' ? 'plain' : v === 'sung';
}

// ---- The tweakers and the rejection model (20 Nov) -------------------------------------------------------------------

/**
 * The tweakers (the author: "four little 'tweakers'… a rejection of one of 'rhythm', 'bass', 'lead' or 'drums' so it
 * gets moved to a new instrument or variation"): each press plays that part another way from the next bar (another
 * instrument where the style has one that suits, and always a new take of its pattern) and is remembered as a
 * rejection, so what was playing is picked less often from then on.
 */
type TweakPart = 'rhythm' | 'bass' | 'lead' | 'drums';
type PartKey = 'keys' | 'bass' | 'drums';
const PART_KEY: Record<Exclude<TweakPart, 'lead'>, PartKey> = { rhythm: 'keys', bass: 'bass', drums: 'drums' };
/** What else can play a part without leaving the style's world (a synth bass stays a synth: its take changes). */
const ALTERNATIVES: Record<PartKey, Record<string, string[]>> = {
  keys: { piano: ['upright', 'epiano'], upright: ['piano', 'epiano'], epiano: ['piano', 'upright'] },
  bass: { electric: ['upright'], upright: ['electric'] },
  drums: { synth: ['recorded'], recorded: ['synth'] },
};
const PART_WORDS: Record<PartKey, Record<string, string>> = {
  keys: { piano: 'grand piano', upright: 'upright piano', epiano: 'electric piano', guitar: 'guitar' },
  bass: { electric: 'bass guitar', upright: 'double bass', synth: 'synth bass', '808': '808', log: 'log drum', acid: 'acid bass' },
  drums: { synth: 'synthesised kit', recorded: 'recorded kit' },
};

/** The parts as tweaked for this track: other instruments, and new takes. */
let pieceParts: { seed: number; parts: NonNullable<Steering['parts']>; tweaks: NonNullable<Steering['tweaks']> } | null = null;

/** This track's parts: as tweaked; otherwise, where the style's own was rejected before, maybe something else. */
function partsNow(): Pick<Steering, 'parts' | 'tweaks'> {
  if (pieceParts?.seed === seed) return { parts: pieceParts.parts, tweaks: pieceParts.tweaks };
  const own = soundFor(getFamily(familyId), {}, seed).sound;
  const rng = makeRng(seed, 'parts');
  const parts: NonNullable<Steering['parts']> = {};
  for (const key of ['keys', 'bass', 'drums'] as PartKey[]) {
    const current = String(own[key] ?? (key === 'keys' ? 'piano' : 'synth'));
    const what: Rejected = key === 'keys' ? 'rhythm' : key;
    const alts = ALTERNATIVES[key][current] ?? [];
    // The style's own, three times as likely as each other, until it has been rejected.
    const pick = alts.length && rejectionWeight(what, current, familyId) < 1 ? pickAvoiding([current, ...alts], what, familyId, () => rng.next(), (o) => (o === current ? 3 : 1)) : current;
    if (pick && pick !== current) (parts as Record<string, string>)[key] = pick;
  }
  return Object.keys(parts).length ? { parts } : {};
}

/** The players kept as they are (the lanes under the lid, step 10), for the piece they were locked in. */
let locks: { seed: number; lanes: Set<Lane> } = { seed: -1, lanes: new Set() };
const locked = (): Set<Lane> => (locks.seed === seed ? locks.lanes : new Set());

/** Another take of a player that plays something else than now (the takes tried in turn); false if it has only the one. */
function newTake(tweaks: NonNullable<Steering['tweaks']>, lane: Exclude<Lane, 'pad'>): boolean {
  const was = tweaks[lane];
  for (let t = 1; t <= (slow ? 3 : 8); t++) {
    tweaks[lane] = (was ?? 0) + t;
    if (player?.differs({ ...steering(), tweaks }, (e) => laneOf(e) === lane)) return true;
  }
  if (was === undefined) delete tweaks[lane];
  else tweaks[lane] = was;
  return false;
}

/** The parts marked down in this piece (a thumb each), and what each was. */
let thumbs: { seed: number; down: Map<TweakPart, string> } = { seed: -1, down: new Map() };
const downNow = () => (thumbs.seed === seed ? thumbs.down : new Map<TweakPart, string>());

/** What plays a part now, as the rejection model names it. */
function playingNow(part: TweakPart): string {
  if (part === 'lead') return steering().hook ?? hookFor(getFamily(familyId), seed);
  const key = PART_KEY[part];
  return String(steering().parts?.[key] ?? soundFor(getFamily(familyId), {}, seed).sound[key] ?? (key === 'keys' ? 'piano' : 'synth'));
}

/**
 * Less of a part in the pieces to come, this one playing on as it is (25 Nov, the author: "you want to down-mark a part but
 * let it play"); pressed again, taken back.
 */
function thumbDown(part: TweakPart): void {
  if (!player?.playing) return;
  const family = getFamily(familyId);
  const down = new Map(downNow());
  const was = down.get(part);
  const value = was ?? playingNow(part);
  // (Held as they are for this piece: what is drawn from now on leaves it out.)
  const now = steering();
  pieceHook ??= null;
  if (pieceHook?.seed !== seed && !$<HTMLSelectElement>('#hook').value && leadMode === 'style') pieceHook = { seed, hook: now.hook ?? hookFor(family, seed) };
  if (pieceParts?.seed !== seed) pieceParts = { seed, parts: now.parts ?? {}, tweaks: now.tweaks ?? {} };
  if (was === undefined) {
    reject(part, value, family.id);
    down.set(part, value);
  } else {
    unreject(part, value, family.id);
    down.delete(part);
  }
  thumbs = { seed, down };
  rebase();
  showThumbs();
  showTaste();
  const name = part === 'lead' ? (HOOK_NAMES[value as SoundOptions['hook']] ?? value) : (PART_WORDS[PART_KEY[part]]?.[value] ?? value);
  const only = part !== 'lead' && !(ALTERNATIVES[PART_KEY[part]][value] ?? []).length;
  say(was !== undefined ? `Taken back: the ${name} in ${family.name}.` : only ? `Noted: less of the ${name}. (${family.name} has no other ${part} to play instead yet, so it may still come.)` : `Less of the ${name} in ${family.name} from the next pieces; this one plays on.`, 4500);
}

function showThumbs(): void {
  const on = !!player?.playing;
  for (const b of document.querySelectorAll<HTMLButtonElement>('.strip-down')) {
    b.disabled = !on;
    b.setAttribute('aria-pressed', String(on && downNow().has(b.dataset.down as TweakPart)));
  }
}

async function tweak(part: TweakPart): Promise<void> {
  if (!player?.playing) return;
  if (part !== 'lead' && locked().has(part)) {
    say(`The ${part} ${part === 'drums' ? 'are' : 'is'} locked (Under the lid, in Advanced).`, 4000);
    return;
  }
  const family = getFamily(familyId);
  flash(`#tweak-${part}`);
  log('tweak');
  if (part === 'lead') {
    await setLeadMode(LEAD_MODES[(LEAD_MODES.indexOf(leadMode) + 1) % LEAD_MODES.length]!);
    return;
  }
  const key = PART_KEY[part];
  const now = steering();
  const current = String(now.parts?.[key] ?? soundFor(family, {}, seed).sound[key] ?? (key === 'keys' ? 'piano' : 'synth'));
  reject(part, current, familyId);
  const alts = ALTERNATIVES[key][current] ?? [];
  const other = alts.length ? pickAvoiding(alts, part, familyId, Math.random) : null;
  const pp = pieceParts?.seed === seed ? { ...pieceParts, parts: { ...pieceParts.parts }, tweaks: { ...pieceParts.tweaks } } : { seed, parts: { ...(now.parts ?? {}) }, tweaks: {} };
  if (other) (pp.parts as Record<string, string>)[key] = other;
  const anew = newTake(pp.tweaks, part);
  pieceParts = pp;
  const tick = await player.steer(steering());
  mark(tick, part.toUpperCase());
  const name = (v: string) => PART_WORDS[key][v] ?? v;
  const label = part === 'rhythm' ? 'The rhythm' : part === 'bass' ? 'The bass' : 'The drums';
  say(other ? `${label}: the ${name(other)} instead of the ${name(current)}, ${anew ? 'playing it another way; ' : ''}the ${name(current)} will come up less often here.` : anew ? `${label} plays another way from the next bar (noted: less of that ${name(current)} take here).` : `${label} has only the one way of playing this in ${family.name}.`, 5000);
  showTaste();
}

/** Change it is a rejection too: of a scene that has only just arrived, otherwise of the style. */
function rejectWhatsPlaying(): void {
  const pos = player?.position();
  if (!pos) return;
  const sketch = pos.composition.sketch;
  const into = pos.pieceBar - (pos.chapter > 0 ? (sketch.sections[1]?.startBar ?? 0) : 0);
  if (sketch.scene && sketch.scene !== 'motorway' && into < 8) reject('scene', sketch.scene, familyId);
  else {
    reject('style', pos.segment.piece.family.id, pos.segment.piece.family.id);
    skippedAt.set(pos.segment.piece.family.id, Date.now());
    // Greyed on the road for the rest of the visit, and Surprise me leaves it alone (the author, 22 Nov).
    skippedStyles.add(pos.segment.piece.family.id);
    markSkipped();
  }
  showTaste();
}

function markSkipped(): void {
  document.querySelectorAll<HTMLButtonElement>('.turn[data-style]').forEach((b) => {
    const off = skippedStyles.has(b.dataset.style ?? '');
    b.classList.toggle('skipped', off);
    b.title = off ? `${b.title.replace(/ \(skipped.*$/, '')} (skipped with Change it: choose it to hear it again)` : b.title.replace(/ \(skipped.*$/, '');
  });
}

setSceneWelcome((s) => rejectionWeight('scene', s));

const piece = (): Piece => ({ family: getFamily(familyId), seed, ...(opened?.frozen && opened.seed === seed && opened.familyId === familyId ? { frozen: opened.frozen } : {}) });

function log(kind: ResponseKind): void {
  const pos = player?.position();
  respond({ kind, familyId, seed, steering: steering(), section: pos?.section.template, pieceBar: pos?.pieceBar });
  showTaste();
}

/** What the taste model has learned, in words, once it has something to say. */
function showTaste(): void {
  const words = describeTaste(learn(tasteResponses()));
  // And what comes up less often: the rejections.
  const less = mostRejected((r) =>
    r.what === 'lead' ? (HOOK_NAMES[r.value as SoundOptions['hook']] ?? r.value)
    : r.what === 'style' ? (FAMILIES[r.value]?.name ?? r.value)
    : r.what === 'scene' ? `the ${(SCENES[r.value as Scene]?.name ?? r.value).toLowerCase()}`
    : `${PART_WORDS[r.what === 'rhythm' ? 'keys' : (r.what as PartKey)]?.[r.value] ?? r.value} in ${FAMILIES[r.style]?.name ?? r.style}`,
  );
  const text = [words, describeMix((id) => FAMILIES[id]?.name ?? id), less.length ? `Less often now: ${less.join(', ')}.` : ''].filter(Boolean).join(' ');
  $('#taste-box').hidden = !text;
  $('#taste').textContent = text;
}

/** The next piece in the current style: the best of several candidates by craft and taste. */
function propose(): string {
  const s = steering();
  const p = proposePiece({ familyId, taste: learn(tasteResponses()), mood: s.mood, hook: s.hook });
  seed = p.seed;
  lastWhy = p.why;
  if (photoAsk && photoAsk.style === familyId) {
    pieceScene = { seed, steer: photoAsk.steer };
    photoAsk = null;
    if (pieceScene.steer.guest && FAMILIES[pieceScene.steer.guest]) lastWhy = `${p.why} With ${getFamily(pieceScene.steer.guest).name} taking the verses, from your picture.`;
  } else if (fuse()) lastWhy = `${p.why} ${fusedWords()}`;
  return lastWhy;
}

/**
 * Style fusion (1 Dec, the author: "this melding together is adding an additional dimension which would be fun to bring to the main
 * driving board too (sort of a 'Style fusion' addition to surprise me where it picks two styles and melds them)"). Tried by link first,
 * `?fusion=1`, with no control on the board until it has been shown: with Surprise me on, each track takes a second style that can take
 * turns with it (in four, tempos meeting), picked as a surprise is, from the listener's taste and playlist; its groove in the verses, the
 * chorus the first style's own (guest.ts, the way the blind listen chose).
 */
// On the board (16 Dec, the author: "Add fusion and leadout to the build as a randomised feature that comes on when choosing the next
// track with 60% likelihood of fusion. And add a likelihood of 'fusion' in the advanced settings as a slider so it can be played with by
// advanced users"): a track Surprise me picks is fused by that chance, rolled once a piece; the lead-out between tracks by the same.
// `?fusion=1` or `0` (and `?leadout=1` or `0`) still force it, for checks and listening.
const FUSION_KEY = 'kumobeat.fusion';
const FUSION_USUAL = 0.6;
const asked = (k: string): number | null => {
  const v = new URLSearchParams(location.search).get(k);
  return v === '1' ? 1 : v === '0' ? 0 : null;
};
/** How often a track takes a second style: the slider, as kept. */
function fusionChance(): number {
  const forced = asked('fusion');
  if (forced !== null) return forced;
  const v = Number($<HTMLInputElement>('#fusion').value);
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : FUSION_USUAL;
}
/** How often a track on the drive leads out with the next one's groove. */
const leadOutChance = (): number => asked('leadout') ?? fusionChance();
/** This piece's roll: fused or not is decided once a piece. */
let fuseRoll: { seed: number; yes: boolean } | null = null;
/** How often a fusion's partner may be any that can take turns, not only one with a like beat (at the usual Variation). */
const FAR_PARTNER = 0.25;
function fuse(): boolean {
  if (!surprise) return false;
  const host = getFamily(familyId);
  // (Fused already for this piece, with a style that can still take turns with it; a fresh start's surprise changes the style after the
  // piece was proposed, and the partner picked for the old one was lost without a word, 1 Dec.)
  if (pieceScene?.seed === seed && (!pieceScene.steer.guest || canInterleave(host, getFamily(pieceScene.steer.guest)))) return !!pieceScene.steer.guest;
  if (fuseRoll?.seed !== seed) fuseRoll = { seed, yes: Math.random() < fusionChance() };
  if (!fuseRoll.yes) return false;
  const list = playlistNow();
  const can = new Set(Object.keys(FAMILIES).filter((g) => (!list || list.has(g)) && !skippedStyles.has(g) && canInterleave(host, getFamily(g))));
  if (!can.size) return false;
  // Most often a partner whose beat is like this one's (the nearest third by where the drums fall: beats.ts); sometimes, by a share
  // that grows with Variation, any (1 Dec, the author: "fusion weighted according to similarity").
  const near = byBeat(familyId, can);
  const pool = Math.random() < shareAt(FAR_PARTNER, Number($<HTMLInputElement>('#variation').value)) ? can : new Set(near.slice(0, Math.max(3, Math.ceil(near.length / 3))));
  const guest = proposeStyle(learn(tasteResponses()), familyId, Math.random, 0.3, skippedStyles, recentStyles, pool);
  if (!pool.has(guest)) return false;
  // (Lite: the partner's groove on this style's own instruments, no second set to load and play.)
  pieceScene = { seed, steer: { guest, guestMode: lite ? 'groove' : FUSION_WAY } };
  return true;
}
const fusedWords = (): string => (pieceScene?.seed === seed && pieceScene.steer.guest ? `Fused with ${getFamily(pieceScene.steer.guest).name}: its groove in the verses${beatLikeness(familyId, pieceScene.steer.guest) < 0.7 ? ', a beat further from this one' : ''}.` : '');
let lastWhy = '';

function mark(tick: number, text: string): void {
  pending = [...pending.filter((p) => p.text !== text), { tick, text }];
}

const SCENE_MARKS = new Set(Object.values(SCENES).map((x) => x.name.toUpperCase()));

/** A change of scenery on the way: its button is lit and counts down until it arrives. */
let sceneComing: { tick: number; scene: Scene } | null = null;

/** A change of scenery replaces any other on the way. */
function markScene(tick: number, scene: Scene): void {
  pending = pending.filter((p) => !SCENE_MARKS.has(p.text));
  mark(tick, SCENES[scene].name.toUpperCase());
  sceneComing = { tick, scene };
  const pos = player?.position();
  showScenery(pos?.composition.sketch.scene ?? 'motorway', pos?.tick ?? 0);
}

function setPlaying(on: boolean): void {
  const play = $<HTMLButtonElement>('#play');
  play.textContent = on ? 'Stop' : 'Play';
  play.setAttribute('aria-pressed', String(on));
  for (const id of ['#next', '#stay', '#keep', '#export', '#build', '#record', '#keep-last', '#tweak-rhythm', '#tweak-bass', '#tweak-lead', '#tweak-drums']) $<HTMLButtonElement>(id).disabled = !on;
  for (const b of document.querySelectorAll<HTMLButtonElement>('.react, #scenery .scene')) b.disabled = !on;
  if (!on) setStaying(false);
  showThumbs();
  showHold();
}

async function playPause(at?: { chapter: number; pieceBar: number }): Promise<void> {
  // Lite (slower devices): a third fewer samples to compute everywhere, and a more relaxed buffer (23 Nov).
  // (If the browser refuses 32 kHz, its own rate: a refusal had left Play stuck.)
  if (!ctx && lite) {
    try {
      ctx = new AudioContext({ latencyHint: 'playback', sampleRate: 32000 });
    } catch {
      ctx = new AudioContext({ latencyHint: 'playback' });
    }
  }
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  // (Stopped while paused: it stays silent as it goes.)
  const wasHeld = heldAt !== null;
  heldAt = null;
  if (wasHeld && player?.playing) player.hush(true);
  await ctx.resume();
  watchPerf(ctx);
  if (!player) {
    player = new LivePlayer(ctx);
    player.lite = lite;
    // A track on the drive leads out with the next one's groove (1 Dec; by link, ?leadout=1, until heard).
    player.leadOut = leadOutChance();
    if (renderAhead) player.renderAhead(RENDER_AHEAD);
    if (renderAhead && new URLSearchParams(location.search).get('media') !== '0') asMedia(ctx, player);
    setDecodeRate(ctx.sampleRate);
    setThrift(lite);
    recorder = new Recorder(ctx, player.output);
    player.onPlay = (n) => recorder!.played(n);
    // Your mix, as you left it.
    player.setTrims(heardTrims());
    player.setTempoScale(tempoNow());
    setDial(dial.level);
  }
  // Always listening, so what you just heard can be kept.
  void recorder?.listen();
  if (player.playing) {
    if (recorder?.recording) await toggleRecord();
    const summary = flushDial();
    savePlace();
    rollMix(null);
    rollDials(null);
    player.stop();
    const last = tracks[tracks.length - 1];
    if (last && last.played === undefined) {
      last.played = (trackClock() - last.since) / 1000;
      countHeard(last.played);
    }
    void showResume();
    renderTracks(true);
    pending = [];
    build = null;
    marks = [];
    setPlaying(false);
    $('#now').textContent = 'Stopped. Press Play to carry on with a new piece.';
    if (summary) say(summary, 6000);
    drawIdle();
    return;
  }
  $('#now').textContent = 'Composing…';
  // With Surprise me on, a fresh start is a surprise too (not when carrying on from a kept place).
  if (surprise && !at) {
    familyId = proposeStyle(learn(tasteResponses()), familyId, Math.random, 0.3, skippedStyles, [], newcomerPlaylist(heardTracks, playlistNow(), skippedStyles));
    $<HTMLInputElement>('#mood').value = String(getFamily(familyId).intent.mood ?? 0.5);
    renderStyles();
    if (fuse()) say(fusedWords(), 4000);
  }
  // (Anything that goes wrong starting is said, not swallowed: Firefox on Android sat at "Composing…" for ever,
  // 23 Nov. And if it is slow, the listener is told what to try.)
  const slowStart = setTimeout(() => say(`Still composing (${perf.step || 'starting'})… If this doesn’t start, try adding ?quality=full to the address and reloading.`, 15000), 20000);
  if (dialsFor !== familyId) rollDials(familyId);
  try {
    const own = learnedMix(familyId);
    const first = openedMix?.seed === seed ? openedMix.trims : trims;
    player.setTrims(silenced(Object.fromEntries(GROUP_LIST.map((g) => [g, (own[g] ?? 0) + (first[g] ?? 0)])) as Trims), true);
    await player.start(piece(), steering(), at);
  } catch (e) {
    clearTimeout(slowStart);
    $('#now').textContent = `Couldn’t start the music: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`;
    console.error(e);
    return;
  }
  clearTimeout(slowStart);
  if (trouble.length) say(`${trouble.length} of the recordings couldn’t be loaded on this device, so some instruments may be missing (the last: ${trouble[trouble.length - 1]})`, 15000);
  newPieceClock();
  log('play');
  setPlaying(true);
  void showResume();
  rebase();
  nextFrame(draw);
}

// ---- The colour map ---------------------------------------------------------------------------------------------

/** Where the motorway sits on the map's energy axis (the piece's own shape moves around it). */
const MAP_HOME_ENERGY = 0.55;
/** Places drawn a little apart from the motorway where their coordinates are close (the backroad). */
const MAP_NUDGE: Partial<Record<Scene, [number, number]>> = { backroad: [-0.14, -0.12] };
const clamp01 = (v: number) => Math.max(0.04, Math.min(0.96, v));
const mapPlaces = (): MapPlace[] => {
  const mood = Number($<HTMLInputElement>('#mood').value);
  return SCENE_ORDER.map((id) => {
    const info = SCENES[id];
    const [nx, ny] = MAP_NUDGE[id] ?? [0, 0];
    return { id, name: info.name, colour: info.colour, x: clamp01(mood + 1.6 * info.mood + nx), y: clamp01(MAP_HOME_ENERGY + 1.6 * info.energy + ny) };
  });
};
const map = { position: null as { x: number; y: number } | null, trail: [] as { x: number; y: number }[], lastTrail: 0, target: null as { x: number; y: number } | null };

const colourMap = new ColourMap($<HTMLCanvasElement>('#colour-map'), {
  onAim: (at) => {
    map.target = at;
  },
  onSteer: (at) => steerTo(at),
  onPlace: (id) => {
    map.target = null;
    if (!player?.playing) {
      say('Press Play, then choose where to go.');
      return;
    }
    goTo(id as Scene);
  },
});

/** The mood and the energy set for a place on the map. */
function aim(at: At): void {
  map.target = at;
  $<HTMLInputElement>('#mood').value = String(Math.round(at.x * 20) / 20);
  $<HTMLInputElement>('#follow').checked = false;
  $<HTMLInputElement>('#energy').disabled = false;
  $<HTMLInputElement>('#energy').value = String(Math.round(at.y * 20) / 20);
}

/**
 * The dial as a search (step 27; off unless ticked under Advanced): in each style, where the listener has liked it best
 * so far, and a little further each way while the dial is in use (search.ts).
 */
let searching = false;
try {
  searching = localStorage.getItem('kumobeat.search') === 'on';
} catch {
  // Off, then.
}
const searches = new Map<string, DialSearch>();
function searchIn(id: string): DialSearch | null {
  if (!searching) return null;
  let s = searches.get(id);
  if (!s) searches.set(id, (s = new DialSearch({ x: Number($<HTMLInputElement>('#mood').value), y: MAP_HOME_ENERGY })));
  return s;
}
/** How long a place is heard before it is judged, seconds; how long after the dial was last moved it still speaks. */
const JUDGE_SECONDS = 25;
const SPEAKS_SECONDS = 8;
let judging = { style: '', sum: 0, n: 0, since: 0 };
setInterval(() => {
  const pos = searching && heldAt === null && player?.playing && !player.staying ? player.position() : null;
  const now = performance.now();
  const style = pos?.segment.piece.family.id ?? '';
  if (!pos || style !== judging.style || style !== familyId) {
    judging = { style, sum: 0, n: 0, since: now };
    return;
  }
  // (Not while the last move is still arriving, nor when the dial has been left alone.)
  if (now - judging.since > 4000 && (now - dial.movedAt < 1000 * SPEAKS_SECONDS || dial.level >= DIAL_HOLD) && dial.touched) {
    judging.sum += dial.level > DIAL_REST ? (dial.level - DIAL_REST) / (1 - DIAL_REST) : (dial.level - DIAL_REST) / DIAL_REST;
    judging.n++;
  }
  if (now - judging.since < 1000 * JUDGE_SECONDS) return;
  const s = searchIn(style)!;
  const was = s.at;
  const to = s.judge(judging.n >= 3 ? judging.sum / judging.n : null);
  judging = { style, sum: 0, n: 0, since: now };
  if (!to) return;
  aim(to);
  steerSoon('THE DIAL');
  rebase();
  const words = [to.x - was.x > 0.03 ? 'brighter' : was.x - to.x > 0.03 ? 'darker' : '', to.y - was.y > 0.03 ? 'livelier' : was.y - to.y > 0.03 ? 'calmer' : ''].filter(Boolean).join(' and ');
  if (words) say(`By your dial, a little ${words}.`, 4000);
}, 1000);

/** Steer to a place on the map (the map's drag, or the elements on the drive). */
function steerTo(at: { x: number; y: number }): void {
  aim(at);
  searchIn(familyId)?.taken(at);
  if (!player?.playing) {
    say('Press Play, then steer.');
    return;
  }
  respond({ kind: 'scenery', familyId, seed, steering: steering(), section: `map ${at.x.toFixed(2)},${at.y.toFixed(2)}` });
  steerSoon('STEERING');
  const words = `${at.x < 0.35 ? 'darker' : at.x > 0.65 ? 'brighter' : 'the same light'} and ${at.y < 0.35 ? 'calmer' : at.y > 0.65 ? 'more intense' : 'steady'}`;
  say(`Steering: ${words}. From the next bar; the key stays (the next track takes the new mood’s).`, 4500);
  }

const elements = new Elements($('#elements'), { steer: steerTo, now: () => (player?.playing ? map.position : null) });

/** The music's place on the map: its mood (and the scenery's) across, its energy now up; gliding, with a trail. */
function drawMap(pos: ReturnType<LivePlayer['position']> | null): void {
  elements.draw();
  if (pos) {
    const scene = pos.composition.sketch.scene;
    const want = {
      x: clamp01(pos.segment.steering.mood + 1.6 * (scene ? SCENES[scene].mood : 0)),
      y: clamp01(pos.composition.intent.at(pos.pieceBar * BAR + (pos.tick % BAR), 'energy')),
    };
    map.position = map.position ? { x: map.position.x + (want.x - map.position.x) * 0.06, y: map.position.y + (want.y - map.position.y) * 0.06 } : want;
    const now = performance.now();
    if (now - map.lastTrail > 300) {
      map.trail = [...map.trail, map.position].slice(-30);
      map.lastTrail = now;
    }
    // Arrived where it was steered: the puck goes.
    if (map.target && !colourMap.aiming && Math.hypot(map.target.x - map.position.x, map.target.y - map.position.y) < 0.05) map.target = null;
  }
  colourMap.update({ places: mapPlaces(), here: pos ? (pos.composition.sketch.scene ?? 'motorway') : null, position: map.position, trail: map.trail, target: map.target });
}

$<HTMLButtonElement>('#let-go').addEventListener('click', () => {
  map.target = null;
  $<HTMLInputElement>('#follow').checked = true;
  $<HTMLInputElement>('#energy').disabled = true;
  steerSoon('ENERGY');
  say('Let go: the piece follows its own shape again.');
});

// ---- Listening modes ------------------------------------------------------------------------------------------

/**
 * How to listen (DESIGN_PLAN section 5a): a drive (the scenery changing, each track blending into the next by a
 * lane change); a DJ set (a new piece every few minutes, blended in, a tunnel when the
 * style changes); an album (each piece a track, ending with a fade or a turn before the next one starts).
 */
type Mode = 'drive' | 'set' | 'album';
const MODES: Record<Mode, { name: string; title: string }> = {
  drive: { name: 'Drive', title: 'A drive through the tracks: the scenery changing, each track blending into the next' },
  set: { name: 'DJ set', title: 'A new piece every few minutes, blended in as a DJ would' },
  album: { name: 'Album', title: 'Tracks: each piece ends (a fade or a turn) and the next starts afresh' },
};
let mode: Mode = 'drive';
try {
  const saved = localStorage.getItem('kumobeat.mode');
  if (saved === 'drive' || saved === 'set' || saved === 'album') mode = saved;
} catch {
  // No storage: start with the drive.
}
/**
 * The tracks (20 Nov, the author: "a 'track list' sort of feel so you can set it going and it will drive through the
 * tracks… about 180 to 200 seconds… a bit longer for House or Furniture music – but nothing more than 400 seconds…
 * unless we have a 'stay here' turned on"). Each piece is a track; in every mode the next comes by itself when this
 * one has had its time, at the next phrase line. Stay here holds it.
 */
interface Track {
  n: number;
  familyId: string;
  seed: number;
  /** When it began (performance.now). */
  since: number;
  /** How long it should play, seconds. */
  seconds: number;
  /** How long it did play, once over. */
  played?: number;
  /** The listener's stars, 1–5. */
  stars?: number;
  /** Its settings as it played, for what is learned from it. */
  steering: Steering;
  /** Saved with its notes as it played (the autosave's), so it can be kept after it has gone by. */
  saved?: SavedPiece;
  kept?: boolean;
}
const LONGEST_TRACK = 400;
let tracks: Track[] = [];
/** The style the next track will be in. */
let upNext = '';

/** (?tracksec=20 in the address: every track that long, so the checks can hear a track end by itself.) */
const TRACK_SECONDS = Number(new URLSearchParams(location.search).get('tracksec')) || 0;
function trackSeconds(id: string): number {
  if (TRACK_SECONDS) return TRACK_SECONDS;
  // A form that is the piece (the crescendo) is never cut short: the track lasts as long as its piece, to the bar.
  const family = getFamily(id);
  if (family.fixedForm) {
    const { sketch } = compose(family, seed);
    return (sketch.totalBars * 4 * 60) / sketch.bpm + 2;
  }
  const [lo, hi] = family.track ?? [140, 160];
  // (A style may ask for longer than the usual longest: the crescendo's build is the piece, 6-7 minutes.)
  return Math.min(Math.max(LONGEST_TRACK, hi), lo + Math.random() * (hi - lo));
}

/**
 * Surprise me (20 Nov, the author: "the 'surprise me' would pick styles/track types for me – so it doesn't need to
 * switch into the track, just be the setting that the next track… is being picked automatically"): on, every next
 * track is a style chosen from the listener's taste, shown as Up next; the track playing carries on. Choosing a style
 * turns it off.
 */
// (On from the start, 24 Nov. Choosing a style turns it off for the visit; only turning it off itself is remembered (1 Dec,
// the author found it off on the phone after testing: a style chosen had been remembered as Surprise me off). A new key,
// so an old remembered 'off' from choosing a style is forgotten.)
const SURPRISE_KEY = 'kumobeat.surpriseOff';
let surprise = true;
try {
  surprise = localStorage.getItem(SURPRISE_KEY) !== '1';
  localStorage.removeItem('kumobeat.surprise');
} catch {
  // On, then.
}
const SURPRISE_TITLE = 'Surprise me: each next track in a style picked for you, from what you like (the one playing carries on; Change it goes to it now)';

/** Tracks heard in this browser so far: a newcomer's first three are electronic (newcomer.ts). */
let heardTracks = 3;
try {
  heardTracks = heardSoFar(localStorage.getItem('kumobeat.heard'), responses().length > 0 || library().length > 0);
  localStorage.setItem('kumobeat.heard', String(heardTracks));
} catch {
  // (Nothing can be remembered, so every visit is the first.)
  heardTracks = 0;
}
function countHeard(seconds: number): void {
  if (seconds < HEARD_SECONDS || heardTracks >= 3) return;
  heardTracks++;
  try {
    localStorage.setItem('kumobeat.heard', String(heardTracks));
  } catch {
    // For this visit.
  }
}

/** What comes next: a surprise; or, in a DJ set, sometimes another style the listener likes; otherwise the same style. */
/** The styles played lately, newest last (the one playing now included), so a surprise seldom goes back to them. */
const recentStyles: string[] = [];
function chooseNext(): void {
  if (recentStyles[recentStyles.length - 1] !== familyId) recentStyles.push(familyId);
  if (recentStyles.length > 8) recentStyles.shift();
  upNext = surprise || (listening() === 'set' && Math.random() < 0.35) ? proposeStyle(learn(tasteResponses()), familyId, Math.random, 0.3, skippedStyles, recentStyles.slice(0, -1), newcomerPlaylist(heardTracks + 1, playlistNow(), skippedStyles)) : familyId;
}

/** A style chosen: played from the next phrase line. Surprise me is a setting instead: the next tracks are picked. */
function chooseStyle(id: string): void {
  // Chosen again on purpose: no longer skipped. Within ten minutes of Change it, that was only trying something else: the
  // rejection and the skip are taken back (27 Nov).
  if (skippedStyles.delete(id)) markSkipped();
  const tried = skippedAt.get(id);
  if (tried !== undefined && Date.now() - tried < 600000) {
    unreject('style', id, id);
    withdraw('skip', id, new Date(tried - 2000).toISOString());
    skippedAt.delete(id);
    showTaste();
  }
  if (id === 'surprise') {
    surprise = !surprise;
    try {
      if (surprise) localStorage.removeItem(SURPRISE_KEY);
      else localStorage.setItem(SURPRISE_KEY, '1');
    } catch {
      // Not remembered.
    }
    chooseNext();
    renderStyles();
    renderTracks(true);
    say(surprise ? `Surprise me: the next tracks are picked for you${player?.playing ? `, starting with ${getFamily(upNext).name}` : ''}. Change it goes there now.` : 'Surprise me off: the tracks stay in this style.', 5000);
    return;
  }
  surprise = false;
  familyId = id;
  $<HTMLInputElement>('#mood').value = String(getFamily(familyId).intent.mood ?? 0.5);
  renderStyles();
  rebase();
  void switchPiece(null, getFamily(familyId).name.toUpperCase(), manoeuvreFor(true)).then((went) => {
    // (With another track already on its way, the one after: the choice was lost, 25 Nov.)
    if (went || !player?.playing) return;
    upNext = id;
    renderTracks(true);
    say(`${getFamily(id).name} next: a track is already on its way.`, 4000);
  });
}

/**
 * How it is listened to: as chosen, but always an album in Lite (24 Nov, the author, from the slow laptop: "a lot of
 * glitching during the transition - probably limit it to 'album' style"): a blend plays two tracks at once.
 */
const listening = (): Mode => (lite ? 'album' : mode);

function renderModes(): void {
  const box = $('#modes');
  box.innerHTML = '';
  for (const m of Object.keys(MODES) as Mode[]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.mode = m;
    b.textContent = MODES[m].name;
    b.disabled = lite && m !== 'album';
    b.title = b.disabled ? `${MODES[m].title}. Not in Lite: a blend plays two tracks at once, too much for a slower device (Sound quality, under Advanced)` : MODES[m].title;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(m === listening()));
    b.addEventListener('click', () => {
      mode = m;
      try {
        localStorage.setItem('kumobeat.mode', m);
      } catch {
        // Not remembered.
      }
      renderModes();
      chooseNext();
      say(`Listening as ${MODES[m].name.toLowerCase()}: ${MODES[m].title.toLowerCase()}.`, 5000);
    });
    box.append(b);
  }
}

/** A new track begins: the last one's time noted, this one's length chosen, what follows it chosen. */
/**
 * The next track's recorded instruments fetched and decoded while this one plays (its style's; its tune's own, chosen
 * with its seed, when it comes), so the change itself has less to do (24 Nov, the slow laptop's transitions).
 */
let readying = 0;
function readyNext(): void {
  clearTimeout(readying);
  if (!player || !upNext) return;
  readying = window.setTimeout(() => {
    const { style, sound } = soundFor(getFamily(upNext), {});
    void loadSetsFor(style, sound).catch(() => undefined);
  }, slow ? 30000 : 8000);
}

/** When the listener last did anything: a track sat through with nobody there says nothing. */
let lastHere = performance.now();
for (const kind of ['pointerdown', 'keydown', 'wheel'] as const) addEventListener(kind, () => (lastHere = performance.now()), { capture: true, passive: true });
/** How much of a track was listened to, nothing pressed (25 Nov: "easier to listen than needing to drive so much"). */
function heardThrough(t: Track): void {
  if (performance.now() - lastHere > 20 * 60 * 1000) return;
  respond({ kind: 'heard', familyId: t.familyId, seed: t.seed, steering: t.steering, share: Math.round(100 * Math.min(1, (t.played ?? 0) / t.seconds)) / 100 });
}

/** Stars for a track, the one playing or one gone by; the same again takes them back. */
function rate(t: Track, stars: number): void {
  t.stars = t.stars === stars ? undefined : stars;
  respond({ kind: 'stars', familyId: t.familyId, seed: t.seed, steering: t.steering, stars: t.stars ?? 0 });
  showTaste();
  renderTracks(true);
  const name = getFamily(t.familyId).name;
  say(t.stars ? `${name}: ${'★'.repeat(t.stars)}${'☆'.repeat(5 - t.stars)}. ${t.stars >= 4 ? 'More like that.' : t.stars <= 2 ? 'Less like that.' : 'Noted.'}${t.stars >= 4 && t.saved && !t.kept ? ' Keep it, beside the stars, if you’d like to hear it again.' : ''}` : `${name}: stars taken back.`, 4000);
}

/** A track kept after the event, as it was saved while it played. */
async function keepTrack(t: Track): Promise<void> {
  if (!t.saved || t.kept) return;
  const p = { ...t.saved, id: `${t.familyId}-${t.seed}-${Date.now()}` };
  t.kept = true;
  await putPiece(p);
  respond({ kind: 'keep', familyId: t.familyId, seed: t.seed, steering: t.steering });
  history.did({ label: `Keep ${p.name}`, undo: async () => (await removePiece(p.id), (t.kept = false), renderTracks(true), renderLibrary()), redo: async () => (await putPiece(p), (t.kept = true), renderTracks(true), renderLibrary()) });
  renderTracks(true);
  await renderLibrary();
  say(`Kept: ${p.name}, its notes and settings. It’s in the Kept list below.`, 4000);
}

function newPieceClock(): void {
  const now = performance.now();
  const last = tracks[tracks.length - 1];
  if (last && last.played === undefined) {
    last.played = (now - last.since) / 1000;
    countHeard(last.played);
    heardThrough(last);
  }
  tracks.push({ n: (last?.n ?? 0) + 1, familyId, seed, since: now, seconds: trackSeconds(familyId), steering: steering() });
  showThumbs();
  if (tracks.length > 40) tracks = tracks.slice(-40);
  chooseNext();
  readyNext();
  renderTracks(true);
  rebase();
}

/** How a new piece arrives in this mode: a style change travels further than another piece in the same style. */
function manoeuvreFor(styleChange: boolean, ending = false): Manoeuvre {
  if (listening() === 'album') return ending ? 'fade' : 'turn';
  if (mode === 'set') return styleChange ? 'tunnel' : 'lane';
  // The drive blends one track into the next (the author, 20 Nov: "keep the 'drive' interpolated transition"; the
  // overlaps heard were tracks stacked by a bug, now fixed).
  return 'lane';
}

const MANOEUVRE_WORDS: Record<Manoeuvre, string> = {
  lane: 'blending in over eight bars',
  tunnel: 'through a tunnel: muffled, then out into it',
  turn: 'a turn: this one slows and rings out, then a fresh start',
  fade: 'this track fades out, then the next begins',
};

/** The next track comes by itself when this one has had its time (in any mode), unless Stay here holds it. */
function autoNext(): void {
  // (Not while a change is being prepared or is on its way: the next track is composed before it's scheduled, and a
  // change into another style is marked with the style's name, so asking again then stacked tracks on top of each
  // other: "two tracks playing on top of each other", 20 Nov.)
  if (!player?.playing || player.staying || switching) return;
  const now = tracks[tracks.length - 1];
  if (!now || heldAt !== null || trackClock() - now.since < now.seconds * 1000) return;
  // (Nor with something marked and still to come; but never past half a minute over.)
  if (pending.length && trackClock() - now.since < (now.seconds + 30) * 1000) return;
  void nextTrack(null, true);
}

/** On to the next track: in the style chosen for it, by the mode's manoeuvre (an album's track ends first). */
async function nextTrack(kind: ResponseKind | null, ending = false): Promise<void> {
  const styleChange = !!upNext && upNext !== familyId;
  if (styleChange) {
    familyId = upNext;
    $<HTMLInputElement>('#mood').value = String(getFamily(familyId).intent.mood ?? 0.5);
    renderStyles();
  }
  await switchPiece(kind, listening() === 'album' ? 'NEXT TRACK' : styleChange ? getFamily(familyId).name.toUpperCase() : 'NEXT PIECE', manoeuvreFor(styleChange, ending));
}

/** A new piece (a new seed, or a new style) from the next phrase line, by the mode's manoeuvre. */
/** A change of piece being prepared (composed, not yet scheduled): one at a time. */
let switching = false;

async function switchPiece(kind: ResponseKind | null, label: string, how: Manoeuvre = manoeuvreFor(false)): Promise<boolean> {
  if (!player?.playing || switching) return false;
  // A change already on its way (scheduled, not yet started): another now would stack a third piece on top.
  const last = player.lastSwitch;
  if (last && ctx && ctx.currentTime < last.start + 0.5) {
    say('The next track is already on its way.');
    return false;
  }
  switching = true;
  try {
    await switchNow(kind, label, how);
    return true;
  } finally {
    switching = false;
  }
}

async function switchNow(kind: ResponseKind | null, label: string, how: Manoeuvre): Promise<void> {
  if (!player) return;
  if (kind) log(kind);
  rollDials(familyId);
  const why = propose();
  // In a key that blends with what's playing: the style's key sharing the most notes with it.
  const now = player.planAt(player.nextBar() * BAR);
  if (now) pieceTonic = { seed, tonic: blendTonic(getFamily(familyId), steering().mood, now.composition.sketch.scale) };
  // (Its style's balance, as learned and as this track will leave it, for the new one's sound.)
  player.setTrims(silenced(mixFor.style === familyId ? mixAfter(familyId, mixChanges()) : learnedMix(familyId)), true);
  const tick = await player.switchTo(piece(), steering(), undefined, how);
  newPieceClock();
  say(how === 'lane' ? why : `${why} Then ${MANOEUVRE_WORDS[how]}.`, how === 'lane' ? 3500 : 6000);
  pending = [];
  build = null;
  marks = [];
  setStaying(false);
  mark(tick, label);
}

function setStaying(on: boolean): void {
  const b = $<HTMLButtonElement>('#stay');
  b.setAttribute('aria-pressed', String(on));
  b.textContent = on ? 'Move on' : 'Stay here';
}

async function steerChanged(label: string): Promise<void> {
  if (!player?.playing) return;
  const tick = await player.steer(steering());
  mark(tick, label);
}

let steerTimer: ReturnType<typeof setTimeout> | null = null;
function steerSoon(label: string): void {
  if (steerTimer) clearTimeout(steerTimer);
  steerTimer = setTimeout(() => void steerChanged(label), 200);
}

function flash(id: string): void {
  const b = $<HTMLButtonElement>(id);
  b.classList.add('flash');
  setTimeout(() => b.classList.remove('flash'), 400);
}

// ---- Drawing --------------------------------------------------------------------------------------------------

function describeNow(): string {
  const pos = player?.position();
  if (!pos) return '';
  const { sketch } = pos.composition;
  const fam = pos.segment.piece.family;
  const key = `${NOTE_NAMES[sketch.scale.tonic]} ${MODE_NAMES[sketch.scale.mode] ?? sketch.scale.mode}`;
  const section = pos.building ? 'Building…' : (SECTION_NAMES[pos.section.template] ?? pos.section.template);
  const inSection = pos.pieceBar - pos.section.startBar + 1;
  const looping = pos.segment.hold ? ' (staying)' : '';
  const round = pos.chapter > 0 ? ` · ${ordinal(pos.chapter + 1)} time round` : '';
  const scene = sketch.scene ? ` · ${SCENES[sketch.scene].name.toLowerCase()}` : '';
  return `${fam.name} · ${key} · ${sketch.meter ? `${sketch.meter.beatBpm} BPM in ${sketch.meter.name}` : `${sketch.bpm} BPM`}${round}${scene} · ${section}${looping}${pos.building ? '' : ` · bar ${inSection} of ${pos.section.bars}`}`;
}


/** The last bar heard, to notice a new time round as it starts. */
let heardStart = -1;
let heard: { piece: Piece; chapter: number; section: string; composition: Composition } | null = null;

function draw(): void {
  if (!player?.playing) return;
  const pos = player.position();
  if (!pos) {
    nextFrame(draw);
    return;
  }
  // Another run heard (the next track): its bars count from the start again, so what was marked in the last one's is
  // past. (Left pending, it kept the next track from coming until this one had played as many bars: a slow track after a
  // quick one stayed at 0:00 for minutes, 24 Nov.)
  if (pos.run.startTime !== heardStart) {
    if (heardStart >= 0) pending = [];
    heardStart = pos.run.startTime;
  }
  if (heard && heard.piece === pos.segment.piece && pos.chapter > heard.chapter) say(describeRound(heard.composition.sketch, pos.composition.sketch), 6000);
  driftDial();
  autoNext();
  sampleDial(pos);
  if (heard && heard.piece === pos.segment.piece && heard.section !== pos.section.id) lowDialDetour();
  showScenery(pos.composition.sketch.scene ?? 'motorway', pos.tick);
  drawMap(pos);
  if (heard && heard.piece.family.id !== pos.segment.piece.family.id) showLeadMode();
  heard = { piece: pos.segment.piece, chapter: pos.chapter, section: pos.section.id, composition: pos.composition };
  const tick = pos.tick;
  pending = pending.filter((p) => p.tick > tick - BEAT);
  if (build && tick > build.drop + 2 * BAR) build = null;
  const plan = (t: number) => player!.planAt(Math.max(0, t));
  const phaseAt = (t: number): Phase => {
    const p = plan(t);
    if (!p) return 'groove';
    if (p.building) return 'build';
    return p.section.kind === 'drop' || (fullHook(p.section) && p.section.kind !== 'break') ? 'drop' : p.section.kind === 'build' ? 'build' : 'groove';
  };
  const labels: { tick: number; text: string }[] = [];
  const firstBar = Math.max(0, Math.floor(tick / BAR) - 1);
  let prev = plan(firstBar * BAR - 1);
  for (let bar = firstBar; bar < firstBar + 8; bar++) {
    const p = plan(bar * BAR);
    if (!p) continue;
    const name = SECTION_NAMES[p.section.template] ?? p.section.template;
    const samePiece = prev && prev.segment.piece === p.segment.piece;
    if (!prev || bar === 0 || p.chapter !== prev.chapter) {
      // A new time round of the same piece is named.
      const scene = p.composition.sketch.scene;
      const where = scene ? `${SCENES[scene].name} · ` : prev?.composition.sketch.scene && samePiece ? 'Motorway · ' : '';
      labels.push({ tick: bar * BAR, text: samePiece && bar > 0 ? `${where}${name} · round ${p.chapter + 1}` : name });
    } else if (p.section.id !== prev.section.id) {
      labels.push({ tick: bar * BAR, text: name });
    }
    prev = p;
  }
  // Something asked for says so in place of the section's name where they meet.
  for (const p of pending) {
    const clash = labels.findIndex((l) => l.tick === p.tick);
    if (clash >= 0) labels.splice(clash, 1);
    labels.push({ tick: p.tick, text: `▸ ${p.text}` });
  }
  marks = marks.filter((m) => m.tick > tick - 2 * BAR);
  // The road's signs are kept current either way (cheap); it's drawn when it shows.
  if (!slow) drawRoadView(pos, plan);
  if (view === 'timeline') drawTimeline($<HTMLCanvasElement>('#timeline'), {
    tick,
    phaseAt,
    progressAt: (t) => {
      const p = plan(t);
      if (!p) return 0;
      if (p.building && p.segment.build) return (Math.floor(t / BAR) - p.segment.build.from + (t % BAR) / BAR) / p.segment.build.bars;
      return (p.pieceBar - p.section.startBar + (t % BAR) / BAR) / p.section.bars;
    },
    originAt: (t) => {
      const p = plan(t);
      return p ? (Math.floor(t / BAR) - (p.pieceBar - p.section.startBar)) * BAR : 0;
    },
    isIntro: () => false,
    buildStart: build?.buildFrom ?? null,
    drop: build?.drop ?? null,
    energyAt: (t) => {
      const p = plan(t);
      return p ? p.composition.intent.at(p.pieceBar * BAR + (t % BAR), 'energy') : 0.5;
    },
    labels,
    reactions: marks,
    sceneAt: (t) => {
      const p = plan(t);
      const scene = p?.composition.sketch.scene;
      return scene ? SCENES[scene].colour : null;
    },
    dial: { value: dial.level, trace: dial.trace, touched: dial.touched },
  });
  $('#now').textContent = describeNow();
  const next = pending[0];
  if (notice && performance.now() > notice.until) notice = null;
  $('#hint').textContent = notice ? notice.text : next ? `Coming up: ${next.text.toLowerCase()} on the next bar line` : '';
  nextFrame(draw);
}

// ---- Styles and library --------------------------------------------------------------------------------------

const GROUPS = ['Dance', 'Hip-hop', 'Mellow', 'Pop & global', 'Guitar bands', 'Soul & funk', 'Folk', 'Classical'] as const;

function renderStyles(): void {
  // (The lead's singer and range are the style's, unless chosen.)
  showLeadMode();
  showLeadRange();
  const box = $('#styles');
  box.innerHTML = '';
  let row = box;
  const chip = (id: string, label: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = label;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === 'surprise' ? surprise : id === familyId));
    b.addEventListener('click', () => chooseStyle(id));
    b.title = id === 'surprise' ? SURPRISE_TITLE : getFamily(id).description;
    row.append(b);
  };
  for (const group of GROUPS) {
    row = document.createElement('div');
    row.className = 'style-group';
    const name = document.createElement('span');
    name.className = 'style-group-name';
    name.textContent = group;
    row.append(name);
    for (const f of Object.values(FAMILIES)) if (f.group === group) chip(f.id, f.name);
    if (group === GROUPS[GROUPS.length - 1]) chip('surprise', 'Surprise me');
    box.append(row);
  }
  renderTurns();
}


// ---- Saved pieces (step 16): kept with their notes, opened, sent as files ------------------------------------------

const breathe = () => new Promise<void>((r) => setTimeout(r, slow ? 40 : 0));

/** The piece being heard, with its notes. */
async function savePiece(): Promise<SavedPiece | null> {
  const c = await player?.capture(240, breathe);
  if (!c) return null;
  const { family, seed: s } = c.piece;
  return {
    format: FORMAT,
    version: SAVED_VERSION,
    id: `${family.id}-${s}-${Date.now()}`,
    name: opened?.seed === s && opened.familyId === family.id && opened.frozen === c.piece.frozen ? opened.name : `${family.name} #${s}`,
    savedAt: new Date().toISOString(),
    familyId: family.id,
    seed: s,
    steering: c.steering,
    place: c.place,
    desk: { tempo: tempoNow(), trims: mixNow(), paused: [...pausedParts] },
    frozen: c.frozen,
  };
}

const placeWords = (p: SavedPiece) => (p.place ? ` · ${p.place.chapter > 0 ? `round ${p.place.chapter + 1}, ` : ''}${(SECTION_NAMES[p.place.section] ?? p.place.section).toLowerCase()}` : '');

const history = new History(() => showHistory());
function showHistory(): void {
  const { undo: u, redo: r } = history.next;
  const set = (id: string, what: string | null, word: string, keys: string) => {
    const b = $<HTMLButtonElement>(id);
    b.disabled = what === null;
    b.title = what === null ? `Nothing to ${word.toLowerCase()} (${keys})` : `${word}: ${what} (${keys})`;
  };
  set('#undo', u, 'Undo', 'Ctrl+Z');
  set('#redo', r, 'Redo', 'Ctrl+Shift+Z');
}

let libraryDrawn = 0;
async function renderLibrary(): Promise<void> {
  const draw = ++libraryDrawn;
  const items = await pieces();
  if (draw !== libraryDrawn) return;
  const list = $('#library');
  list.innerHTML = '';
  $('#empty').hidden = items.length > 0;
  for (const p of items) {
    const li = document.createElement('li');
    const button = (cls: string, text: string, title: string, go: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.textContent = text;
      b.title = title;
      if (cls !== 'kept-play') b.setAttribute('aria-label', title);
      b.addEventListener('click', go);
      return b;
    };
    li.append(
      button('kept-play', `${p.name}${placeWords(p)}`, `${getFamily(p.familyId).name}, kept ${new Date(p.savedAt).toLocaleString()}${p.frozen ? ', with its notes' : ' (its recipe only: from before notes were kept)'}`, () => void openPiece(p)),
      button('kept-tool', '✎', `Rename ${p.name}`, () => void renamePiece(p)),
      button('kept-tool', 'Export', `Export ${p.name}: WAV, stems, MIDI`, () => openExport(p)),
      button('kept-tool', '⤓', `Save ${p.name} as a file`, () => download(p)),
      button('kept-remove', '×', `Remove ${p.name}`, () => void dropPiece(p)),
    );
    list.append(li);
  }
}

async function keepPiece(): Promise<void> {
  const p = await savePiece();
  if (!p) return;
  // Kept again: the one before gives way to it.
  const before = (await pieces()).filter((x) => x.familyId === p.familyId && x.seed === p.seed);
  const lasts = await putPiece(p);
  for (const x of before) await removePiece(x.id);
  if (before[0]) p.name = before[0].name;
  if (before[0]) await putPiece(p);
  history.did({
    label: `Keep ${p.name}`,
    undo: async () => {
      await removePiece(p.id);
      for (const x of before) await putPiece(x);
      await renderLibrary();
    },
    redo: async () => {
      await putPiece(p);
      for (const x of before) await removePiece(x.id);
      await renderLibrary();
    },
  });
  flash('#keep');
  await renderLibrary();
  say(lasts ? `Kept: ${p.name}, its notes, your settings and where you were. It’s in the Kept list below.` : `Kept: ${p.name}, but this browser isn’t letting Kumobeat store anything, so only until the page is closed: save it as a file (⤓ in the Kept list) to have it for good.`, lasts ? 4000 : 10000);
}

async function dropPiece(p: SavedPiece): Promise<void> {
  await removePiece(p.id);
  history.did({ label: `Remove ${p.name}`, undo: async () => (await putPiece(p), renderLibrary()), redo: async () => (await removePiece(p.id), renderLibrary()) });
  await renderLibrary();
  say(`Removed ${p.name}. Undo brings it back.`, 5000);
}

async function renamePiece(p: SavedPiece): Promise<void> {
  const name = prompt('A name for this piece', p.name)?.trim().slice(0, 80);
  if (!name || name === p.name) return;
  const set = async (n: string) => {
    await putPiece({ ...p, name: n });
    if (opened?.id === p.id) opened = { ...opened, name: n };
    await renderLibrary();
  };
  await set(name);
  history.did({ label: 'Rename', undo: () => set(p.name), redo: () => set(name) });
}

function download(p: SavedPiece): void {
  const url = URL.createObjectURL(new Blob([toFile(p)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName(p);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** A piece from a file: kept, and played. */
async function openFile(file: File): Promise<void> {
  try {
    if (file.size > MOST_BYTES) throw new SavedError('it is too big to be one');
    const read = fromFile(await file.text());
    // (A place of its own in the list, whatever the file says it is.)
    const p = { ...read, id: `${read.familyId}-${read.seed}-${Date.now()}` };
    await putPiece(p);
    await renderLibrary();
    await openPiece(p);
  } catch (e) {
    const why = e instanceof SavedError ? e.message : 'it couldn’t be read';
    if (!(e instanceof SavedError)) console.error(e);
    // (Under Play too: the line under the road is only there as it plays.)
    say(`${file.name} can’t be opened: ${why}.`, 10000);
    if (!player?.playing) $('#now').textContent = `${file.name} can’t be opened: ${why}.`;
  }
}

/** A saved piece as it was: its notes, its settings, your mix, from where it was kept. */
async function openPiece(k: SavedPiece): Promise<void> {
  if (switching) return;
  if (heldAt !== null) await hold(false);
  switching = true;
  try {
    opened = k;
    familyId = k.familyId;
    seed = k.seed;
    const st = k.steering;
    rollDials(k.familyId);
    showSteering(st);
    $<HTMLSelectElement>('#hook').value = '';
    pieceHook = st.hook ? { seed: k.seed, hook: st.hook } : null;
    pieceParts = st.parts || st.tweaks ? { seed: k.seed, parts: st.parts ?? {}, tweaks: st.tweaks ?? {} } : { seed: k.seed, parts: {}, tweaks: {} };
    pieceVoice = { seed: k.seed, ...(st.singer ? { singer: st.singer } : {}), ...(st.leadRange !== undefined ? { leadRange: st.leadRange } : {}) };
    // (Kept before the range slider: its tune as tunes were then written.)
    pieceTune = { seed: k.seed, tune: st.tune ?? WRITTEN, ...(st.mode ? { mode: st.mode } : {}) };
    pieceTonic = st.tonic === undefined ? null : { seed: k.seed, tonic: st.tonic };
    if (k.frozen) {
      // (As it was kept: over what has been learned of the style since, which the dials start from.)
      const own = learnedMix(k.familyId);
      openedMix = { seed: k.seed, trims: Object.fromEntries(GROUP_LIST.map((g) => [g, (k.desk.trims[g] ?? 0) - (own[g] ?? 0)])) as Trims };
      pausedParts.clear();
      for (const g of k.desk.paused) pausedParts.add(g);
      if (player?.playing) player.setTrims(silenced(k.desk.trims), true);
    }
    renderStyles();
    showLeadMode();
    showLeadRange();
    // (What was just set is the piece's, not something the listener changed: said at once, before the waiting below, where
    // a slow machine took it for an undoable change.)
    rebase();
    const at = k.place ? { chapter: k.place.chapter, pieceBar: k.place.pieceBar } : undefined;
    if (player?.playing) {
      const tick = await player.switchTo(piece(), steering(), at, manoeuvreFor(true));
      newPieceClock();
      pending = [];
      marks = [];
      build = null;
      setStaying(false);
      mark(tick, 'KEPT PIECE');
    } else {
      await playPause(at ?? { chapter: 0, pieceBar: 0 });
    }
    if (k.frozen) setTempoScale(k.desk.tempo / tempoBase(), true);
    // (Its dials as it was kept, not changes of the listener's to learn from.)
    dialsStart = dialsAt();
  } finally {
    switching = false;
    rebase();
  }
}

/** Show a piece's settings on the controls. */
function showSteering(st: Steering): void {
  $<HTMLInputElement>('#mood').value = String(st.mood);
  $<HTMLInputElement>('#variation').value = String(st.variation);
  $<HTMLInputElement>('#follow').checked = st.energy === null;
  $<HTMLInputElement>('#energy').disabled = st.energy === null;
  if (st.energy !== null) $<HTMLInputElement>('#energy').value = String(st.energy);
  $<HTMLInputElement>('#evolve').value = String(st.evolve ?? 0.5);
  $<HTMLInputElement>('#richness').value = String(st.richness ?? 0.5);
  $<HTMLInputElement>('#element').value = String(st.element ?? 0.5);
  $<HTMLSelectElement>('#words').value = st.singing ?? (st.words === 'plain' ? 'plain' : st.words ? 'sung' : 'off');
  $<HTMLSelectElement>('#learned').value = st.learned ? 'learned' : 'recorded';
}

// ---- Export (step 15) ---------------------------------------------------------------------------------------------

/** What is being exported: a kept piece, or the one playing (written down as the window opens). */
let exporting: Promise<SavedPiece | null> = Promise.resolve(null);
let exportRun = 0;
let exportBusy = false;
let exportWaiting = false;
for (const [id, t] of Object.entries(TARGETS)) $<HTMLSelectElement>('#export-target').add(new Option(t.name, id));

function openExport(p: SavedPiece | null): void {
  const box = $<HTMLDialogElement>('#export-box');
  if (box.open) return;
  // (One still being made, or made and not yet downloaded while the window was shut, is shown.)
  if (!exportBusy && !exportWaiting) {
    clearExport();
    const what = p ?? (player?.playing ? savePiece() : null);
    exporting = Promise.resolve(what);
    void exporting.then((x) => {
      $('#export-what').textContent = x ? `${x.name}, from its first bar to its last, with your settings and your mix.` : 'There is nothing to export yet.';
      $<HTMLButtonElement>('#export-go').disabled = !x;
    });
  }
  exportWaiting = false;
  box.showModal();
}
/** The last one's file let go of, and the window ready for another. */
function clearExport(): void {
  const link = $<HTMLAnchorElement>('#export-link');
  if (link.href) URL.revokeObjectURL(link.href);
  link.removeAttribute('href');
  link.hidden = true;
  $('#export-progress').textContent = '';
  $<HTMLProgressElement>('#export-bar').hidden = true;
  $<HTMLButtonElement>('#export-go').disabled = true;
  $('#export-what').textContent = '';
}
async function runExport(): Promise<void> {
  const p = await exporting;
  if (!p || exportBusy) return;
  const on = (id: string) => $<HTMLInputElement>(id).checked;
  const status = $('#export-progress');
  if (!on('#export-mix') && !on('#export-stems') && !on('#export-midi') && !on('#export-piece')) {
    status.textContent = 'Tick at least one thing to export.';
    return;
  }
  const run = ++exportRun;
  clearExport();
  $('#export-what').textContent = p.name;
  exportBusy = true;
  const bar = $<HTMLProgressElement>('#export-bar');
  bar.hidden = false;
  $<HTMLFieldSetElement>('#export-choices').disabled = true;
  try {
    const family = getFamily(p.familyId);
    const done = await exportPiece({
      piece: { family, seed: p.seed, ...(p.frozen ? { frozen: p.frozen } : {}) },
      steering: p.steering,
      trims: Object.fromEntries(GROUP_LIST.map((g) => [g, p.desk.paused.includes(g as Group) ? -100 : (p.desk.trims[g] ?? 0)])) as Trims,
      tempoScale: p.desk.tempo,
      name: p.name,
      mix: on('#export-mix'),
      stems: on('#export-stems'),
      midi: on('#export-midi'),
      ...(on('#export-piece') ? { saved: { name: p.name, data: toFile(p) } } : {}),
      target: TARGETS[$<HTMLSelectElement>('#export-target').value]!.target,
      sectionNames: SECTION_NAMES,
      progress: (what, at) => {
        if (run !== exportRun) return;
        status.textContent = what === 'Playing it' ? `Playing it: ${Math.round(100 * at)}%` : `${what}…`;
        bar.value = at;
      },
      breathe,
    });
    const link = $<HTMLAnchorElement>('#export-link');
    link.href = URL.createObjectURL(done.file);
    link.download = done.fileName;
    link.textContent = `Download (${(done.file.size / 1e6).toFixed(done.file.size < 1e7 ? 1 : 0)} MB)`;
    link.hidden = false;
    const silent = Object.entries(done.stemLufs).filter(([, l]) => !(l > -70)).map(([k]) => k);
    status.textContent = done.seconds
      ? `Ready: ${clock(done.seconds)}, ${done.report.outputLufs.toFixed(1)} LUFS, true peak ${done.report.outputTruePeak.toFixed(1)} dB.${silent.length ? ` Nothing in: ${silent.join(', ')}.` : ''}`
      : 'Ready.';
    exportWaiting = !$<HTMLDialogElement>('#export-box').open;
    if (exportWaiting) say(`${p.name} is exported: press Export to download it.`, 10000);
  } catch (e) {
    console.error(e);
    status.textContent = `It couldn’t be exported: ${e instanceof Error ? e.message : String(e)}${on('#export-stems') ? ' (The stems take a lot of memory: try without them.)' : ''}`;
  } finally {
    exportBusy = false;
    bar.hidden = true;
    $<HTMLFieldSetElement>('#export-choices').disabled = false;
    $<HTMLButtonElement>('#export-go').disabled = false;
  }
}
$<HTMLButtonElement>('#export').addEventListener('click', () => openExport(null));
$<HTMLButtonElement>('#export-go').addEventListener('click', () => void runExport());

// ---- Autosave: what was playing, to carry on with -----------------------------------------------------------------

const AUTO_PLACE = 'kumobeat.autoPlace';
let autoKey = '';
let autoId = '';
/** The piece itself: another saved copy of the same style and seed is another piece. */
let autoPiece: Piece | null = null;
let saving = false;
/** Where the piece has got to (small, so it can be written at any moment, the page closing included). */
function savePlace(): void {
  const pos = player?.playing ? player.position() : null;
  if (!pos || !autoId || !autoId.startsWith(`${pos.segment.piece.family.id}-${pos.segment.piece.seed}-`)) return;
  try {
    localStorage.setItem(AUTO_PLACE, JSON.stringify({ id: autoId, place: { chapter: pos.chapter, pieceBar: pos.section.startBar, section: pos.section.template } }));
  } catch {
    // From where its notes were saved, then.
  }
}
async function autosave(): Promise<void> {
  const pos = player?.playing ? player.position() : null;
  if (!pos || saving) return;
  const { piece: p, steering: st } = pos.segment;
  const key = JSON.stringify([p.family.id, p.seed, st, pos.chapter, tempoNow(), mixNow(), [...pausedParts]]);
  if (key === autoKey && p === autoPiece) return savePlace();
  saving = true;
  try {
    const saved = await savePiece();
    if (!saved) return;
    await putAuto(saved);
    for (const t of tracks) {
      if (t.familyId !== saved.familyId || t.seed !== saved.seed) continue;
      t.saved = saved;
      t.steering = saved.steering;
    }
    // (Not if the next piece came in while it was being written: that is saved in its turn.)
    autoKey = player?.position()?.segment.piece === p ? key : '';
    autoPiece = p;
    autoId = saved.id;
    savePlace();
  } finally {
    saving = false;
  }
}
setInterval(() => void autosave().catch((e) => console.warn('Autosave:', e)), 5000);
addEventListener('pagehide', savePlace);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) savePlace();
});

/** The piece that was playing when the page was closed (or Stop pressed), offered by Play. */
async function showResume(): Promise<void> {
  const b = $<HTMLButtonElement>('#resume');
  const p = player?.playing ? null : await getAuto();
  if (!p || player?.playing) {
    b.hidden = true;
    return;
  }
  try {
    const at = JSON.parse(localStorage.getItem(AUTO_PLACE) ?? 'null') as { id: string; place: NonNullable<SavedPiece['place']> } | null;
    if (at?.id === p.id) Object.assign(p, checkSaved({ ...p, place: at.place, frozen: undefined }), { frozen: p.frozen });
  } catch {
    // Where its notes were saved.
  }
  b.hidden = false;
  b.textContent = `↻ Carry on: ${p.name}`;
  b.title = `${p.name}${placeWords(p)}, as you left it`;
  b.onclick = () => void openPiece(p);
}

// ---- Recording ----------------------------------------------------------------------------------------------

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;

function showRecordButton(): void {
  const b = $<HTMLButtonElement>('#record');
  const on = !!recorder?.recording;
  b.setAttribute('aria-pressed', String(on));
  b.textContent = on ? `■ Stop ${clock((performance.now() - recordingSince) / 1000)}` : '● Record';
  if (on) setTimeout(showRecordButton, 250);
}

async function toggleRecord(): Promise<void> {
  if (!recorder) return;
  if (!recorder.recording) {
    await recorder.start();
    recordingSince = performance.now();
    log('record');
    showRecordButton();
    say('Recording what you hear. Press again to stop: you’ll get a mastered WAV and a MIDI file.');
    return;
  }
  const n = recordings.length + 1;
  const name = `Kumobeat recording ${n}`;
  const finishing = recorder.stop(name);
  showRecordButton();
  say('Mastering the recording…', 20000);
  const rec = await finishing;
  if (!rec) {
    say('That recording was too short to keep.');
    return;
  }
  recordings.push(rec);
  renderRecordings();
  say(`Recorded ${clock(rec.seconds)}, mastered to ${rec.lufs.toFixed(1)} LUFS. Download it below.`);
}

/** Keep what was just heard: the last 30 s to 2 min, mastered (recording forward, if it is, carries on). */
async function keepLast(): Promise<void> {
  if (!recorder) return;
  const want = Number($<HTMLSelectElement>('#keep-length').value) || 60;
  const have = recorder.available();
  if (have < 2) {
    say('Nothing heard yet to keep.');
    return;
  }
  const seconds = Math.min(want, have);
  log('keep-last');
  say('Keeping what you just heard…', 20000);
  const rec = await recorder.keepLast(seconds, `Kumobeat, the last ${clock(seconds)}`);
  if (!rec) {
    say('There wasn’t enough to keep.');
    return;
  }
  recordings.push(rec);
  renderRecordings();
  say(`Kept the last ${clock(rec.seconds)}${seconds < want ? ' (all there was)' : ''}, mastered to ${rec.lufs.toFixed(1)} LUFS. Download it below.`);
}

function renderRecordings(): void {
  $('#recordings-box').hidden = recordings.length === 0;
  const list = $('#recordings');
  list.innerHTML = '';
  recordings.forEach((r, i) => {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.className = 'kept-play';
    label.textContent = `${r.name} · ${clock(r.seconds)}`;
    const file = `kumobeat-recording-${i + 1}`;
    const link = (blob: Blob, ext: string, text: string) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${file}.${ext}`;
      a.textContent = text;
      return a;
    };
    li.append(label, link(r.wav, 'wav', 'WAV'), link(r.midi, 'mid', 'MIDI'));
    list.append(li);
  });
}

// ---- Reactions ------------------------------------------------------------------------------------------------

const REACTION_KIND: Record<Reaction, ResponseKind> = { love: 'like', samey: 'samey', ugh: 'ugh' };
const reactionButton = (r: Reaction) => (r === 'love' ? '#like' : `#react-${r}`);

function renderReactions(): void {
  const box = $('#reactions');
  for (const r of REACTION_ORDER) {
    const info = REACTIONS[r];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'react';
    b.id = reactionButton(r).slice(1);
    b.disabled = true;
    b.title = `${info.title} (${info.key}${r === 'love' ? ' or L' : ''})`;
    b.innerHTML = `${badgeSvg(r)}<span>${info.label}</span>`;
    b.addEventListener('click', () => void react(r));
    box.append(b);
  }
}

/**
 * The page's animation at 30 frames a second, not the screen's rate (23 Nov: Kumobeat online was too demanding for
 * slower phones, tablets and laptops; the road's look is 1980s already). Each loop keeps its own clock.
 */
const FRAME_MS = 1000 / 30;
const lastFrame = new Map<() => void, number>();
function nextFrame(loop: () => void): void {
  requestAnimationFrame(function wait(now) {
    // Lite draws at 12 a second; and for half a minute after the audio last fell behind, at 8, so the sound gets the
    // processor (an old two-core laptop stuttered, 23 Nov: the page's drawing starved the audio thread).
    const frame = slow ? 160 : now - perf.audioSlowAt < 30000 ? 125 : lite ? 83 : FRAME_MS;
    // (A few ms early is close enough: a 60 Hz screen's frames come every 16.7 ms.)
    if (now - (lastFrame.get(loop) ?? -Infinity) < frame - 4) return void requestAnimationFrame(wait);
    lastFrame.set(loop, now);
    timed('draw', loop);
  });
}

// ---- Sound quality: Full, or Lite for slower devices (23 Nov) -------------------------------------------------

/** Whether this device looks slow: a phone or tablet, or a computer with few cores or little memory. */
function slowDevice(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return handheld() || (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
}
/** A phone or a tablet. */
function handheld(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  const mobile = nav.userAgentData?.mobile ?? /Android|iPhone|iPad|iPod|Mobile|Silk|Tablet/i.test(nav.userAgent);
  // (An iPad asks for the desktop site and calls itself a Mac: a Mac with a touch screen is one.)
  const ipad = /Macintosh/.test(nav.userAgent) && navigator.maxTouchPoints > 1;
  return mobile || ipad;
}
/**
 * Playing on a phone as music apps do (30 Nov, the author: "the phone's battery saver - turning off the screen - also turns off music"):
 * the sound goes through an ordinary audio element, which Android treats as media playback, with the lock screen's controls (play,
 * pause, the next track); and the screen is kept on while it plays. Whether a battery saver still stops it is the phone's own setting.
 */
function asMedia(ctx: AudioContext, p: LivePlayer): void {
  const stream = ctx.createMediaStreamDestination();
  const el = document.createElement('audio');
  el.srcObject = stream.stream;
  el.setAttribute('playsinline', '');
  document.body.append(el);
  p.routeTo(stream);
  void el.play().catch(() => p.routeTo(ctx.destination));
  const ms = (navigator as Navigator & { mediaSession?: MediaSession }).mediaSession;
  if (ms) {
    ms.setActionHandler('play', () => void (heldAt !== null ? hold(false) : playPause()));
    ms.setActionHandler('pause', () => void hold(true));
    ms.setActionHandler('nexttrack', () => $<HTMLButtonElement>('#next').click());
  }
  void keepAwake();
}
/** The lock screen says what is playing. */
function showMedia(): void {
  const ms = (navigator as Navigator & { mediaSession?: MediaSession }).mediaSession;
  if (!ms || typeof MediaMetadata === 'undefined' || !player?.rendering) return;
  const name = getFamily(familyId).name;
  if (ms.metadata?.title !== name) ms.metadata = new MediaMetadata({ title: name, artist: 'Kumobeat', artwork: [{ src: `${import.meta.env.BASE_URL}brand/kumobeat-mark-256.png`, sizes: '256x256', type: 'image/png' }] });
  ms.playbackState = player.playing && heldAt === null ? 'playing' : 'paused';
}
/** The screen kept on while playing on a phone (asked again when the page comes back into view). */
let wake: { release: () => Promise<void> } | null = null;
async function keepAwake(): Promise<void> {
  const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
  if (!wl || wake) return;
  try {
    wake = await wl.request('screen');
    (wake as unknown as EventTarget).addEventListener?.('release', () => (wake = null));
  } catch {
    // Not allowed now (a battery saver, or the page out of view): asked again when it comes back.
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && player?.rendering && player.playing) void keepAwake();
});
setInterval(showMedia, 1000);

/**
 * Rendering ahead on phones and tablets (30 Nov, ahead.ts): the music made a few seconds ahead into finished audio, so a busy moment
 * or a pause on the main thread can't break it. `?ahead=1` or `?ahead=0` to choose.
 */
// The voice as it was before 16 Dec is the default again (the author: "We had it better before"); ?voice=new for the voice made a
// person's and fitted to VocalSet.
if (new URLSearchParams(location.search).get('voice') === 'new') voiceSource.human = true;
// The sung voice made anew (17 Dec, LEADS 22): the default since 18 Dec (round six heard); ?voice=old for the voice before it, the
// band's grit on it again and the singers in the short room as they were. The singers kept out of the short room (voiceTone.open,
// "singing into a bottle"; round seven) since 18 Dec: ?room=on puts them back in it.
if (new URLSearchParams(location.search).get('voice') === 'old') {
  voiceSource.next = false;
  voiceTone.clean = false;
  voiceTone.open = false;
  voiceTone.home = false;
}
if (new URLSearchParams(location.search).get('room') === 'on') voiceTone.open = false;
// (English since 19 Dec, the author: "I'd keep English words on - I think that needs a fuller listen over time"; ?words=latin for the
// Latin-like.)
if (new URLSearchParams(location.search).get('words') === 'latin') lyricTone.english = false;
// The singer's rasp off since round nine (voiceTone.rasp): ?rasp=on for it.
if (new URLSearchParams(location.search).get('rasp') === 'on') voiceTone.rasp = true;
// Consonants made in the mouth (voiceTone.mouth, LEADS 23; off until heard): ?mouth=on.
if (new URLSearchParams(location.search).get('mouth') === 'on') voiceTone.mouth = true;
// The electric guitars as they were, on the classical guitar's strings (16 Dec): ?guitar=old.
if (new URLSearchParams(location.search).get('guitar') === 'old') electricSource.learned = false;
// The style changes of 19 Dec, each with a way back (families/trials.ts): ?builds=old, ?metal=old, ?waltz=old, ?chanson=old,
// ?celtic=old, ?discobass=old,
// ?country=old; ?styles=before for all of them.
applyStyleTrials(new URLSearchParams(location.search));
const renderAhead = ((p) => (p === '1' ? true : p === '0' ? false : handheld()))(new URLSearchParams(location.search).get('ahead'));
let quality = 'auto';
try {
  quality = localStorage.getItem('kumobeat.quality') ?? 'auto';
} catch {
  // Auto, then.
}
const forced = new URLSearchParams(location.search).get('quality');
if (forced === 'lite' || forced === 'full') quality = forced;
const lite = quality === 'lite' || (quality === 'auto' && slowDevice());
document.documentElement.classList.toggle('lite', lite);
{
  const q = document.querySelector<HTMLSelectElement>('#quality');
  if (q) {
    q.value = quality === 'lite' || quality === 'full' ? quality : 'auto';
    q.addEventListener('change', () => {
      try {
        localStorage.setItem('kumobeat.quality', q.value);
        // (Judged afresh.)
        localStorage.removeItem('kumobeat.slow');
      } catch {
        // Only for this visit.
      }
      say(`Sound quality: ${q.value === 'auto' ? `Auto (${slowDevice() ? 'Lite' : 'Full'} on this device)` : q.value === 'lite' ? 'Lite' : 'Full'}. It takes effect when the page is reloaded.`, 6000);
    });
  }
}

// ---- Too slow for the drive (25 Nov) ----------------------------------------------------------------------------

/**
 * Too slow to run Kumobeat fully (the author): said, and the road put away for the bars, everything drawn less. Known
 * from the cores, from last time (in Lite), or found as it plays; never when Full is asked for by name.
 */
let slow = false;
function goSlow(): void {
  if (slow || quality === 'full') return;
  slow = true;
  document.documentElement.classList.add('slow');
  const note = $('#slow-note');
  note.hidden = false;
  note.textContent = `This device is too slow to run Kumobeat fully, so the road is off and the music shows as bars.${lite ? '' : ' Lite may play more smoothly: choose it at Sound quality, under Advanced, and reload the page.'}`;
  const road = document.querySelector<HTMLButtonElement>('.view-switch [data-view="road"]')!;
  road.disabled = true;
  road.title = 'This device is too slow for the road (Sound quality: Full, under Advanced, brings it back)';
  setView('timeline');
}
setInterval(() => {
  if (slow || !player?.playing || !tooSlow(perf.lags)) return;
  if (lite) {
    try {
      localStorage.setItem('kumobeat.slow', '1');
    } catch {
      // Found again next time.
    }
  }
  goSlow();
}, 2000);

// ---- What this device's sound costs (?measure, 30 Nov) ------------------------------------------------------------

if (new URLSearchParams(location.search).has('measure')) {
  const box = document.createElement('div');
  box.className = 'perf-meter';
  const text = document.createElement('pre');
  text.textContent = 'Measuring what the sound costs on this device: about two or three minutes. Keep this page open.';
  box.append(text);
  document.body.append(box);
  const lines: string[] = [];
  void import('./app/measure.ts').then(async ({ measure }) => {
    const results = await measure(lite, (line) => {
      lines.push(line);
      text.textContent = lines.join('\n');
    });
    const report = { measured: results, lite, device: { cores: navigator.hardwareConcurrency, agent: navigator.userAgent, screen: `${screen.width}x${screen.height}@${devicePixelRatio}` }, sent: new Date().toISOString() };
    const sent = await fetch('/__perf', { method: 'POST', body: JSON.stringify(report) }).then((x) => x.ok, () => false);
    text.textContent = `${lines.join('\n')}\n\n${sent ? 'Done, and sent to this computer.' : 'Done (not served from your computer: nothing sent).'}`;
  }).catch((e) => (text.textContent = `Measuring failed: ${String(e)}`));
}

// ---- The performance meter (?perf in the address) ---------------------------------------------------------------

if (new URLSearchParams(location.search).has('perf')) {
  const box = document.createElement('div');
  box.className = 'perf-meter';
  const text = document.createElement('pre');
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copy';
  copy.addEventListener('click', () => {
    const r = JSON.stringify({ ...perfReport(ctx ?? null, lite).data, sessionsAlive: sessionsAlive() }, null, 1);
    void navigator.clipboard?.writeText(r).then(() => (copy.textContent = 'Copied'), () => (text.textContent = r));
  });
  // Sent to the computer serving the page, on the home network (`npm run phone`): no email, nothing leaves the network (30 Nov).
  const send = document.createElement('button');
  send.type = 'button';
  send.textContent = 'Send to this computer';
  send.addEventListener('click', () => {
    const r = JSON.stringify({ ...perfReport(ctx ?? null, lite).data, sessionsAlive: sessionsAlive(), sent: new Date().toISOString() });
    send.textContent = 'Sending…';
    void fetch('/__perf', { method: 'POST', body: r })
      .then((x) => (send.textContent = x.ok ? 'Sent' : 'Not served from your computer'))
      .catch(() => (send.textContent = 'Not served from your computer'));
  });
  box.append(text, copy, send);
  document.body.append(box);
  setInterval(() => (text.textContent = perfReport(ctx ?? null, lite).lines.join('\n')), 500);
}

/** People react a moment after they hear something: what they react to was playing about this long ago. */
const LAG_SECONDS = 1.5;
const lagTicks = (bpm: number) => (LAG_SECONDS * bpm * PPQ) / 60;

/** The tune instruments Ugh can swap between. */
const HOOK_SOUNDS: SoundOptions['hook'][] = ['pluck', 'vibes', 'kalimba', 'marimba', 'piano', 'flute', 'sax', 'horns', 'clarinet', 'violin', 'harp', 'glock', 'harmonica', 'ocarina', 'lead', 'square', 'brass', 'voice', 'talkbox', 'bells', 'guitar', 'whistle', 'accordion', 'cello', 'oboe', 'horn'];
const HOOK_NAMES: Record<SoundOptions['hook'], string> = {
  pluck: 'soft pluck', vibes: 'vibraphone', kalimba: 'kalimba', marimba: 'marimba', piano: 'grand piano', flute: 'flute', sax: 'tenor sax', horns: 'horns',
  clarinet: 'clarinet', violin: 'violin', harp: 'harp', glock: 'glockenspiel', harmonica: 'harmonica', ocarina: 'ocarina',
  lead: 'analog lead', square: 'soft square', brass: 'synth brass', voice: 'voice', talkbox: 'talk box', bells: 'FM bells', guitar: 'lead guitar', whistle: 'tin whistle', accordion: 'accordion', cello: 'cello', oboe: 'oboe', horn: 'French horn',
};

/** The scenery planned from the next bar line (what a change would be a change from). */
function sceneAhead(): Scene {
  const p = player?.planAt(player.nextBar() * BAR);
  return p?.composition.sketch.scene ?? 'motorway';
}

async function react(r: Reaction): Promise<void> {
  const pos = player?.position();
  if (!pos) return;
  const where = (SECTION_NAMES[pos.section.template] ?? pos.section.template).toLowerCase();
  marks.push({ tick: pos.tick, reaction: r });
  flash(reactionButton(r));
  log(REACTION_KIND[r]);
  if (r === 'love') {
    say(`♥ Loved: this moment in the ${where}. Kumobeat will remember what you enjoy.`);
    return;
  }
  if (player?.staying) $<HTMLButtonElement>('#stay').click();
  if (r === 'samey') {
    // Samey: a change of scenery from the next phrase, somewhere it isn't now.
    const here = sceneAhead();
    const d = player!.detour(detourFrom(Math.random, here));
    if (!d) return;
    markScene(d.tick, d.scene);
    say(`Noted: a bit samey. From the next phrase, ${SCENES[d.scene].words}.`, 6000);
    return;
  }
  // Ugh: another tune instrument at once, and a scene of a different colour from the next phrase.
  const family = getFamily(familyId);
  const now = steering().hook ?? hookFor(family, seed);
  // (A style with real players' leads only swaps to another of those.)
  const others = HOOK_SOUNDS.filter((h) => h !== now && (!ORGANIC_ONLY(family.group, family.id) || ORGANIC_LEADS.includes(h)));
  const hook = others[Math.floor(Math.random() * others.length)]!;
  // For this piece: the listener's own choice under More controls, if any, is replaced; otherwise the next piece
  // goes back to its style's sounds.
  if ($<HTMLSelectElement>('#hook').value) $<HTMLSelectElement>('#hook').value = hook;
  else pieceHook = { seed, hook };
  await player!.steer(steering());
  const d = player!.detour(undefined, { contrast: true });
  if (!d) return;
  markScene(d.tick, d.scene);
  say(`Ugh, noted. The tune moves to ${HOOK_NAMES[hook]}, and from the next phrase, ${SCENES[d.scene].words}.`, 6000);
}

// ---- Scenery ----------------------------------------------------------------------------------------------------

function renderScenery(): void {
  const box = $('#scenery');
  for (const scene of SCENE_ORDER) {
    const info = SCENES[scene];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip scene';
    b.dataset.scene = scene;
    b.disabled = true;
    b.setAttribute('aria-pressed', 'false');
    b.style.setProperty('--scene', info.colour);
    b.title = `${info.words[0]!.toUpperCase()}${info.words.slice(1)}`;
    b.innerHTML = `<span class="scene-dot" aria-hidden="true"></span>${info.name}<span class="scene-count" aria-live="polite"></span>`;
    b.addEventListener('click', () => goTo(scene));
    box.append(b);
  }
}

function goTo(scene: Scene): void {
  if (!player?.playing) return;
  respond({ kind: 'scenery', familyId, seed, steering: steering(), section: scene });
  if (player.staying) $<HTMLButtonElement>('#stay').click();
  const d = player.detour(scene);
  if (!d) return;
  markScene(d.tick, scene);
  say(`From the next phrase: ${SCENES[scene].words}.`, 5000);
}

/**
 * The scenery being heard, lit on its button; one on the way pulses and counts down the bars until it arrives, so a
 * press is seen to have been taken even though the music waits for the next phrase.
 */
function showScenery(scene: Scene, tick: number): void {
  if (sceneComing && tick >= sceneComing.tick) sceneComing = null;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#scenery .scene')) {
    const coming = sceneComing?.scene === b.dataset.scene ? sceneComing : null;
    const bars = coming ? Math.max(1, Math.ceil((coming.tick - tick) / BAR)) : 0;
    b.classList.toggle('coming', !!coming);
    b.setAttribute('aria-pressed', String(!sceneComing ? b.dataset.scene === scene : !!coming));
    const count = b.querySelector('.scene-count')!;
    const text = coming ? `in ${bars} bar${bars === 1 ? '' : 's'}` : '';
    if (count.textContent !== text) count.textContent = text;
  }
}

// ---- The like dial ---------------------------------------------------------------------------------------------

/** The dial's trace for the line on the timeline, and whether it has been moved for this piece. */
const dial = { touched: false, level: 0.45, movedAt: 0, lastFrame: 0, detouredAt: 0, trace: [] as { tick: number; value: number }[] };

/**
 * Left alone, the dial drifts back to rest over about 20 seconds; the rest is a little below the middle, so the
 * music leans gently towards change (the author found a slightly low dial good for background listening). Up at
 * "love it" it stays where it was put.
 */
const DIAL_REST = 0.45;
const DIAL_HOLD = 0.85;

function setDial(v: number): void {
  dial.level = Math.max(0, Math.min(1, v));
  $<HTMLInputElement>('#dial').value = String(dial.level);
  // The dial steers: below the middle the journey takes more detours, above it stays on the motorway.
  if (player) player.wander = 0.5 + (0.5 - dial.level) * 1.4;
}

function driftDial(): void {
  const now = performance.now();
  // By the clock, not the frame count: a background tab draws rarely.
  const dt = dial.lastFrame && now - dial.lastFrame < 60000 ? (now - dial.lastFrame) / 1000 : 0;
  dial.lastFrame = now;
  if (now - dial.movedAt < 6000 || dial.level >= DIAL_HOLD || dial.level === DIAL_REST) return;
  const step = 0.025 * dt;
  setDial(Math.abs(dial.level - DIAL_REST) <= step ? DIAL_REST : dial.level + Math.sign(DIAL_REST - dial.level) * step);
}

/** A dial held low says "not this": at each new section, a detour (at most one every 20 seconds). */
function lowDialDetour(): void {
  if (!dial.touched || dial.level > 0.32 || performance.now() - dial.detouredAt < 20000 || !player) return;
  dial.detouredAt = performance.now();
  const d = player.detour(detourFrom(Math.random, sceneAhead()));
  if (!d) return;
  markScene(d.tick, d.scene);
  say(`Your dial is low: from the next phrase, ${SCENES[d.scene].words}.`, 6000);
}
/** What the dial said about the piece being heard, matched (with the lag) to the sections it was said about. */
let listened = newListening(null);

function newListening(piece: Piece | null) {
  return { piece, steering: steering(), sum: 0, n: 0, bySection: new Map<string, { sum: number; n: number }>(), peak: null as null | { value: number; section: string; bar: number } };
}

function nudgeDial(by: number): void {
  dial.touched = true;
  dial.movedAt = performance.now();
  setDial(dial.level + by);
}

function sampleDial(pos: NonNullable<ReturnType<LivePlayer['position']>>): void {
  // A new piece is being heard: sum up the last one and start again from the middle.
  if (listened.piece !== pos.segment.piece) {
    const summary = flushDial();
    if (summary) say(`${summary} The dial is back at rest for this one.`, 6000);
    listened = newListening(pos.segment.piece);
    dial.touched = false;
    setDial(DIAL_REST);
    dial.trace = [];
  }
  const value = dial.level;
  const last = dial.trace.at(-1);
  if (last && pos.tick < last.tick) dial.trace = [];
  if (!last || pos.tick - last.tick >= BEAT / 8 || last.value !== value) dial.trace.push({ tick: pos.tick, value });
  dial.trace = dial.trace.filter((p) => p.tick > pos.tick - 2 * BAR);
  if (!dial.touched) return;
  const then = player!.planAt(Math.max(0, pos.tick - lagTicks(pos.run.bpm)));
  if (!then || then.segment.piece !== listened.piece) return;
  const v = value * 2 - 1;
  listened.sum += v;
  listened.n++;
  const t = listened.bySection.get(then.section.template) ?? { sum: 0, n: 0 };
  listened.bySection.set(then.section.template, { sum: t.sum + v, n: t.n + 1 });
  if (!listened.peak || v > listened.peak.value) listened.peak = { value: v, section: then.section.template, bar: then.pieceBar - then.section.startBar + 1 };
}

/** Store what the dial said about the piece just heard; returns a sentence about it, or null if it wasn't used. */
function flushDial(): string | null {
  const l = listened;
  if (!l.piece || l.n < 30) return null;
  const bySection = Object.fromEntries([...l.bySection].filter(([, t]) => t.n >= 10).map(([k, t]) => [k, Math.round((t.sum / t.n) * 100) / 100]));
  respond({ kind: 'dial', familyId: l.piece.family.id, seed: l.piece.seed, steering: l.steering, dial: Math.round((l.sum / l.n) * 100) / 100, bySection });
  showTaste();
  listened = newListening(l.piece);
  if (!l.peak || l.peak.value <= 0) return 'Noted what your dial said about that piece.';
  return `Your dial peaked in the ${(SECTION_NAMES[l.peak.section] ?? l.peak.section).toLowerCase()} (bar ${l.peak.bar}).`;
}

$<HTMLInputElement>('#dial').addEventListener('input', (e) => {
  dial.touched = true;
  dial.movedAt = performance.now();
  setDial(Number((e.currentTarget as HTMLInputElement).value));
});
window.addEventListener('pagehide', () => void flushDial());


// ---- Wiring ---------------------------------------------------------------------------------------------------

$<HTMLButtonElement>('#play').addEventListener('click', () => {
  // A fresh start gets a fresh proposal; stopping doesn't.
  if (!player?.playing) say(propose());
  void playPause();
});
{
  // Style fusion's chance (the slider in More controls), kept for this browser.
  const f = $<HTMLInputElement>('#fusion');
  const shown = () => ($('#fusion-now').textContent = `${Math.round(Number(f.value) * 100)}%`);
  try {
    const kept = localStorage.getItem(FUSION_KEY);
    if (kept !== null && Number.isFinite(Number(kept))) f.value = String(Math.max(0, Math.min(1, Number(kept))));
  } catch {
    // Not kept: the usual.
  }
  shown();
  f.addEventListener('input', () => {
    shown();
    try {
      localStorage.setItem(FUSION_KEY, f.value);
    } catch {
      // For this visit.
    }
    if (player) player.leadOut = leadOutChance();
  });
}
{
  // Playing around (learning.ts): try things without teaching it.
  const box = $<HTMLInputElement>('#playing-around');
  box.checked = !learning();
  document.documentElement.classList.toggle('playing-around', box.checked);
  box.addEventListener('change', () => {
    playAround(box.checked);
    document.documentElement.classList.toggle('playing-around', box.checked);
    say(box.checked ? 'Playing around: nothing you do now is learnt. What was learnt before still counts.' : 'Learning again: what you do from now on is learnt.', 5000);
  });
}
$<HTMLButtonElement>('#forget-taste').addEventListener('click', () => {
  forgetTaste();
  forgetRejections();
  forgetMix();
  forgetDials();
  player?.setTrims(heardTrims());
  showTaste();
  say('Forgotten: Kumobeat starts learning your taste afresh.');
});
/** This listener's settings as text (settings-report.ts). */
function settingsText(): string {
  const at = dialsAt();
  const off = [...offPlaylist].sort();
  return settingsReport({
    build: __KUMOBEAT_BUILD__,
    at: new Date(),
    now: {
      style: familyId,
      seed,
      playing: !!player?.playing,
      lead: String(steering().hook ?? ''),
      trims,
      dials: {
        ...(Math.abs(at.tempo / dialsStart.tempo - 1) > 0.005 ? { tempo: at.tempo } : {}),
        ...(Math.abs(at.variation - dialsStart.variation) > 0.01 ? { variation: at.variation } : {}),
        ...(at.range !== null && at.range !== dialsStart.range ? { range: at.range } : {}),
      },
    },
    settings: [
      ['Sound quality', `${quality}${quality === 'auto' ? ` (${lite ? 'lite' : 'full'})` : ''}`],
      ['Listen as', mode],
      ['Surprise me', surprise ? 'on' : 'off'],
      ['Style fusion', `${Math.round(fusionChance() * 100)}%`],
      ['Playing around', learning() ? 'no' : 'yes, nothing learnt'],
      ['Lead', leadMode],
      ['Energy', String(steering().energy ?? 'follows the piece')],
      ['Mood, richness, earth to air, each time round', [steering().mood, steering().richness, steering().element, steering().evolve].join(', ')],
      ['Paused', [...pausedParts].join(', ') || 'none'],
      ['Off the playlist', off.join(', ') || 'none'],
    ],
    ...allLearned(),
    rejections: rejections(),
    responses: tasteResponses(),
    taste: describeTaste(learn(tasteResponses())),
  });
}
$<HTMLButtonElement>('#copy-settings').addEventListener('click', async () => {
  const box = $<HTMLTextAreaElement>('#settings-text');
  box.value = settingsText();
  box.hidden = false;
  try {
    await navigator.clipboard.writeText(box.value);
    say('Copied: your settings, as text.');
  } catch {
    // (No clipboard here, or not allowed: selected, to be copied by hand.)
    box.focus();
    box.select();
    say('Select and copy the text: this browser didn’t let it be copied for you.', 6000);
  }
});
$<HTMLButtonElement>('#record').addEventListener('click', () => void toggleRecord());
$<HTMLButtonElement>('#keep-last').addEventListener('click', () => void keepLast());
$<HTMLButtonElement>('#next').addEventListener('click', () => {
  // (Not when a change is already on its way: that press does nothing.)
  const last = player?.lastSwitch;
  const able = player?.playing && !switching && !(last && ctx && ctx.currentTime < last.start + 0.5);
  // After three or more tracks of one group, Change it says "enough of this for now", not "I don't like it" (27 Nov, the author: stuck
  // in Dance "makes me want to switch, without it necessarily meaning I don't like it - it's just too much of one thing").
  const enough = !!able && enoughOfOne();
  if (able && !enough) rejectWhatsPlaying();
  if (enough) {
    say(`Something else: enough ${getFamily(familyId).group} for now (not counted against it).`, 4000);
    if (surprise) upNext = proposeStyle(learn(tasteResponses()), familyId, Math.random, 0.3, skippedStyles, recentStyles, playlistNow());
  }
  if (heldAt !== null) void hold(false);
  void nextTrack(enough ? null : 'skip');
});
/** Whether the last three tracks (this one too) were all of one group. */
function enoughOfOne(): boolean {
  const last = tracks.slice(-3);
  return last.length === 3 && last.every((t) => FAMILIES[t.familyId]?.group === getFamily(familyId).group);
}
for (const part of ['rhythm', 'bass', 'lead', 'drums'] as TweakPart[]) $<HTMLButtonElement>(`#tweak-${part}`).addEventListener('click', () => void tweak(part));
for (const b of document.querySelectorAll<HTMLButtonElement>('.strip-down')) b.addEventListener('click', () => thumbDown(b.dataset.down as TweakPart));
showLeadMode();
$<HTMLButtonElement>('#keep').addEventListener('click', () => {
  log('keep');
  void keepPiece();
});
$<HTMLInputElement>('#open-file').addEventListener('change', (e) => {
  const input = e.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  // (So the same file can be chosen again.)
  input.value = '';
  if (file) void openFile(file);
});
$<HTMLButtonElement>('#undo').addEventListener('click', () => void undo());
$<HTMLButtonElement>('#redo').addEventListener('click', () => void redo());
$<HTMLButtonElement>('#stay').addEventListener('click', () => {
  if (!player?.playing) return;
  const on = !player.staying;
  log('stay');
  const tick = player.stay(on);
  setStaying(on);
  mark(tick, on ? 'STAY' : 'MOVE ON');
  say(on ? 'Staying in this section: it loops, still varying, until you press Move on.' : 'Moving on: the piece carries on from here.');
});
$<HTMLButtonElement>('#build').addEventListener('click', () => {
  if (!player?.playing) return;
  log('build');
  build = player.buildAndDrop(2);
  pending = [];
  setStaying(false);
});
$<HTMLInputElement>('#follow').addEventListener('change', (e) => {
  $<HTMLInputElement>('#energy').disabled = (e.currentTarget as HTMLInputElement).checked;
  steerSoon('ENERGY');
});
$<HTMLInputElement>('#energy').addEventListener('input', () => steerSoon('ENERGY'));
$<HTMLInputElement>('#mood').addEventListener('input', () => steerSoon('MOOD'));
$<HTMLInputElement>('#richness').addEventListener('input', () => steerSoon('RICHNESS'));
$<HTMLSelectElement>('#words').addEventListener('change', () => steerSoon('WORDS'));
$<HTMLSelectElement>('#learned').addEventListener('change', () => steerSoon('LEAD SOUND'));
$<HTMLInputElement>('#element').addEventListener('input', () => steerSoon(Number($<HTMLInputElement>('#element').value) < 0.5 ? 'EARTH' : 'AIR'));
$<HTMLInputElement>('#variation').addEventListener('input', () => steerSoon('VARIATION'));
// The variation by the tempo (24 Nov): the same lever, kept in step whichever is moved.
$<HTMLInputElement>('#variation-strip').addEventListener('input', () => {
  $<HTMLInputElement>('#variation').value = $<HTMLInputElement>('#variation-strip').value;
  steerSoon('VARIATION');
});
(function variationLoop() {
  const [lever, strip] = [$<HTMLInputElement>('#variation'), $<HTMLInputElement>('#variation-strip')];
  if (document.activeElement !== strip && strip.value !== lever.value) strip.value = lever.value;
  setTimeout(variationLoop, 300);
})();
$<HTMLInputElement>('#evolve').addEventListener('input', () => steerSoon('EVOLVE'));
$<HTMLSelectElement>('#hook').addEventListener('change', () => steerSoon('HOOK SOUND'));
$<HTMLInputElement>('#search').checked = searching;
$<HTMLInputElement>('#search').addEventListener('change', (e) => {
  searching = (e.currentTarget as HTMLInputElement).checked;
  searches.clear();
  try {
    localStorage.setItem('kumobeat.search', searching ? 'on' : 'off');
  } catch {
    // For this visit.
  }
  say(searching ? 'The dial searches: love it or change it as you listen, and the music drifts towards what you like.' : 'The dial no longer searches.', 5000);
});
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'z' || e.key === 'Z' || e.key === 'y')) {
    // (A box of text has its own undo.)
    if (e.target instanceof HTMLInputElement && ['text', 'search'].includes(e.target.type)) return;
    e.preventDefault();
    void (e.key === 'y' || e.shiftKey ? redo() : undo());
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.repeat) return;
  const click = (id: string) => {
    e.preventDefault();
    const b = $<HTMLButtonElement>(id);
    if (!b.disabled) b.click();
  };
  // (In full screen Space pauses, as the button there does.)
  if (e.code === 'Space') click(document.fullscreenElement ? '#hold' : '#play');
  else if (e.key === 'n' || e.key === 'N') click('#next');
  else if (e.key === 'k' || e.key === 'K') click('#keep');
  else if (e.key === 'l' || e.key === 'L') click('#like');
  else if (/^[1-3]$/.test(e.key)) click(reactionButton(REACTION_ORDER[Number(e.key) - 1]!));
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    nudgeDial(e.key === 'ArrowUp' ? 0.1 : -0.1);
  }
  else if (e.key === 'e' || e.key === 'E') click('#export');
  else if (e.key === 's' || e.key === 'S') click('#stay');
  else if (e.key === 'r' || e.key === 'R') click('#record');
  else if (e.key === 'j' || e.key === 'J') click('#keep-last');
  else if (e.key === 'b' || e.key === 'B') click('#build');
});

/** Before anything plays, the timeline invites a press rather than sitting empty. */
function drawIdle(): void {
  if (view === 'road') {
    drawRoadIdle();
    return;
  }
  const canvas = $<HTMLCanvasElement>('#timeline');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  const g = canvas.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const css = getComputedStyle(document.documentElement);
  g.fillStyle = css.getPropertyValue('--muted').trim() || '#888';
  g.font = '600 15px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(canvas.clientWidth > 720 ? 'Press Play, and the music appears here as it’s made: one block per beat, height for energy.' : 'Press Play: the music appears here', canvas.clientWidth / 2, canvas.clientHeight / 2);
}

const more = $<HTMLDetailsElement>('#more');
try {
  more.open = localStorage.getItem('kumobeat.more') === 'open';
} catch {
  // No storage: the panel starts closed.
}
more.addEventListener('toggle', () => {
  try {
    localStorage.setItem('kumobeat.more', more.open ? 'open' : 'closed');
  } catch {
    // Not remembered; that's fine.
  }
});

renderStyles();
renderReactions();
renderScenery();
renderModes();
drawMap(null);
setDial(DIAL_REST);
void renderLibrary();
void showResume();
showTaste();
$<HTMLInputElement>('#mood').value = String(getFamily(familyId).intent.mood ?? 0.5);
{
  // Opened on a style (?style=nocturne&mood=0.2&richness=0.6&element=0.3, as the photo page does): that one first, for this visit.
  const asked = new URLSearchParams(location.search);
  const id = asked.get('style');
  if (id && Object.hasOwn(FAMILIES, id)) {
    familyId = id;
    surprise = false;
    const m = Number(asked.get('mood'));
    $<HTMLInputElement>('#mood').value = String(asked.has('mood') && m >= 0 && m <= 1 ? m : (getFamily(id).intent.mood ?? 0.5));
    // And the scene's richness and earth or air (scene matching, 1 Dec).
    for (const k of ['richness', 'element'] as const) {
      const v = Number(asked.get(k));
      if (asked.has(k) && v >= 0 && v <= 1) $<HTMLInputElement>(`#${k}`).value = String(Math.round(v * 20) / 20);
    }
    // A track made from the picture: its pace in the style's tempo range, its looseness, a second style taking turns, its grain.
    const unit = (k: string) => {
      const v = Number(asked.get(k));
      return asked.has(k) && v >= 0 && v <= 1 ? Math.round(v * 100) / 100 : undefined;
    };
    const guest = asked.get('with');
    const grain = (asked.get('grain') ?? '').split(',').filter(Boolean).map((x) => Math.max(-1, Math.min(1, Number(x) / 9))).filter((x) => Number.isFinite(x));
    const steer = {
      ...(unit('tempo') !== undefined ? { tempoAt: unit('tempo')! } : {}),
      ...(unit('loose') !== undefined ? { variation: unit('loose')! } : {}),
      // (How it takes over: the guest's groove on the host's own instruments, unless asked otherwise. The author's blind listen, 1 Dec:
      // smooth in all five pairs rated, best in three; the whole band at once noticeable in five of six.)
      ...(guest && Object.hasOwn(FAMILIES, guest) && guest !== id ? { guest, guestMode: (GUEST_MODES as readonly string[]).includes(asked.get('way') ?? '') ? (asked.get('way') as GuestMode) : FUSION_WAY } : {}),
      ...(grain.length >= 3 && grain.length <= 24 ? { grain } : {}),
    };
    if (Object.keys(steer).length) photoAsk = { style: id, steer };
    renderStyles();
  }
}
drawIdle();

// A read-only handle for the browser checks.
declare global {
  interface Window {
    kumobeat?: { grid: () => unknown; state: () => unknown; player: () => LivePlayer | null; noiseMap: () => unknown; road: () => unknown; tracks: () => unknown; chooseStyle: (id: string) => void; perf: () => unknown };
  }
}
window.kumobeat = {
  player: () => player,
  perf: () => ({ ...perfReport(ctx, lite).data, sessionsAlive: sessionsAlive() }),
  road: () => ({ view, signs: roadSigns }),
  tracks: () => ({ surprise, upNext, familyId, count: tracks.length, list: tracks.map((t) => ({ n: t.n, familyId: t.familyId, seconds: t.seconds, since: t.since, stars: t.stars, saved: !!t.saved, kept: !!t.kept })) }),
  grid: () => ({ lines: gridView.shown }),
  noiseMap: () => ({ paint: NOISE_MAP.paint.size, reroll: NOISE_MAP.reroll, scale: NOISE_MAP.scale }),
  chooseStyle: (id: string) => chooseStyle(id),
  state: () => ({ recording: recorder?.recording ?? false, recordings: recordings.map((r) => ({ name: r.name, seconds: r.seconds, lufs: r.lufs, wav: r.wav.size, midi: r.midi.size })), playing: player?.playing ?? false, familyId, seed, pending, build, marks, sceneComing: sceneComing && { scene: sceneComing.scene, label: document.querySelector(`#scenery [data-scene="${sceneComing.scene}"]`)?.textContent ?? '' }, dial: { touched: dial.touched, value: dial.level, points: dial.trace.length }, wander: player?.wander ?? null, scene: player?.position()?.composition.sketch.scene ?? 'motorway', staying: player?.staying ?? false, why: lastWhy, map: { position: map.position, target: map.target }, mode, lastSwitch: player?.lastSwitch ?? null, hook: steering().hook ?? null, taste: $('#taste').textContent, hint: $('#hint').textContent, now: describeNow() }),
};

// ---- The noise map under the lid (step 42) ------------------------------------------------------------------------

const noiseView = new NoiseMapView($<HTMLCanvasElement>('#noise-map'));
let mapPiece = '';

function drawNoiseMap(): void {
  if (!$<HTMLDetailsElement>('#lid').open) return;
  const pos = player?.playing ? player.position() : null;
  if (!pos) {
    noiseView.draw(null);
    return;
  }
  const sketch = pos.composition.sketch;
  // Paint belongs to a piece: a new piece starts unpainted.
  const id = `${pos.segment.piece.family.id}#${pos.segment.piece.seed}`;
  if (id !== mapPiece) {
    if (mapPiece && NOISE_MAP.paint.size) {
      NOISE_MAP.paint.clear();
      noiseMapChanged();
    }
    mapPiece = id;
  }
  const bars = sketch.sections.reduce((a, s) => Math.max(a, s.startBar + s.bars), 0);
  const into = (pos.tick % (4 * PPQ)) / (4 * PPQ);
  noiseView.draw({
    seed: pos.segment.piece.seed,
    leanSeed: sketch.seed + 7919 * (sketch.chapter ?? 0),
    bars,
    at: pos.pieceBar + into,
    sections: sketch.sections.map((s) => ({ startBar: s.startBar, bars: s.bars, name: s.id })),
  });
}

(function mapLoop() {
  drawNoiseMap();
  nextFrame(mapLoop);
})();

onNoiseMapChange(() => noiseView.invalidate());

// ---- The step grid and the players' lanes under the lid (steps 10 and 14) ------------------------------------------

const gridView = new StepGridView($<HTMLCanvasElement>('#step-grid'));
const GRID_BARS = 2;
/** The section looked at (by its first bar), and how far into it; null: what is playing. */
let gridAt: { chapter: number; startBar: number; into: number; seed: number } | null = null;
let gridSections = '';
let lanesDrawn = '';

function gridPlace(): { bars: GridBar[]; at: number | null } | null {
  const pos = player?.playing ? player.position() : null;
  if (!pos) return null;
  const { sketch } = pos.composition;
  if (gridAt && (gridAt.seed !== pos.segment.piece.seed || gridAt.chapter !== pos.chapter)) gridAt = null;
  // The sections to choose from: this time round's.
  const key = `${pos.segment.piece.family.id}${sketch.seed}.${pos.chapter}.${sketch.sections.map((s) => `${s.id}${s.startBar}`).join()}`;
  const select = $<HTMLSelectElement>('#grid-section');
  if (key !== gridSections) {
    gridSections = key;
    select.replaceChildren(new Option('what is playing', ''), ...sketch.sections.map((s) => new Option(`${(SECTION_NAMES[s.template] ?? s.template).toLowerCase()}, bars ${s.startBar + 1}–${s.startBar + s.bars}`, String(s.startBar))));
    select.value = gridAt ? String(gridAt.startBar) : '';
  }
  if (gridAt) {
    const s = sketch.sections.find((x) => x.startBar === gridAt!.startBar);
    if (s) {
      gridAt.into = Math.max(0, Math.min(gridAt.into, Math.floor((s.bars - 1) / GRID_BARS) * GRID_BARS));
      const first = s.startBar + gridAt.into;
      const bars: GridBar[] = [];
      for (let b = first; b < Math.min(first + GRID_BARS, s.startBar + s.bars); b++) bars.push({ sketch, section: s, pieceBar: b, events: pos.composition.bar(b) });
      const at = pos.pieceBar + (pos.tick % BAR) / BAR - first;
      return { bars, at: !pos.building && at >= 0 && at < bars.length ? at : null };
    }
  }
  const now = Math.floor(pos.tick / BAR);
  const first = now - (now % GRID_BARS);
  const bars: GridBar[] = [];
  for (let b = first; b < first + GRID_BARS; b++) {
    const l = player!.look(b);
    if (l) bars.push({ sketch: l.composition.sketch, section: l.section, pieceBar: l.pieceBar, events: l.events });
    else if (bars.length) break;
  }
  return { bars, at: pos.tick / BAR - first };
}

function drawLanes(): void {
  const on = !!player?.playing;
  const key = `${on}/${seed}/${[...locked()].join()}`;
  if (key === lanesDrawn) return;
  lanesDrawn = key;
  const box = $('#lanes');
  box.replaceChildren(
    ...LANES.filter((l) => l.id !== 'pad').map((l) => {
      const row = document.createElement('span');
      row.className = 'lane';
      row.dataset.lane = l.id;
      const name = document.createElement('span');
      name.textContent = l.name;
      const isLocked = locked().has(l.id);
      const button = (cls: string, text: string, title: string, go: () => void) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `respond small ${cls}`;
        b.textContent = text;
        b.title = title;
        b.setAttribute('aria-label', title);
        b.addEventListener('click', go);
        return b;
      };
      const lock = button('lane-lock', isLocked ? '🔒' : '🔓', isLocked ? `Unlock the ${l.name.toLowerCase()}` : `Lock the ${l.name.toLowerCase()}: new takes leave it alone`, () => lockLane(l.id));
      lock.setAttribute('aria-pressed', String(isLocked));
      const take = button('lane-take', '↻', `A new take of the ${l.name.toLowerCase()}, from the next bar`, () => void takeLanes([l.id as Exclude<Lane, 'pad'>]));
      lock.disabled = !on;
      take.disabled = !on || isLocked;
      row.append(name, take, lock);
      return row;
    }),
  );
  $<HTMLButtonElement>('#take-rest').disabled = !on;
}

function lockLane(lane: Lane): void {
  const lanes = new Set(locked());
  if (!lanes.delete(lane)) lanes.add(lane);
  locks = { seed, lanes };
  drawLanes();
}

/** New takes of some players, the others as they are. */
async function takeLanes(lanes: Exclude<Lane, 'pad'>[]): Promise<void> {
  if (!player?.playing) return;
  const now = steering();
  const tweaks = { ...now.tweaks };
  const done = lanes.filter((l) => !locked().has(l) && newTake(tweaks, l));
  const names = (xs: string[]) => xs.map((l) => LANES.find((x) => x.id === l)!.name.toLowerCase()).join(', ');
  if (!done.length) {
    say(`Nothing to change: ${names(lanes) || 'every player'} ${lanes.length > 1 ? 'have' : 'has'} only the one way of playing this, or ${lanes.length > 1 ? 'are' : 'is'} locked.`, 5000);
    return;
  }
  pieceParts = { seed, parts: now.parts ?? {}, tweaks };
  const tick = await player.steer(steering());
  mark(tick, 'NEW TAKE');
  say(`A new take from the next bar: ${names(done)}.`, 4000);
}
$('#take-rest').addEventListener('click', () => void takeLanes((['drums', 'bass', 'rhythm', 'tune', 'arrange'] as const).filter((l) => !locked().has(l))));
$<HTMLSelectElement>('#grid-section').addEventListener('change', (e) => {
  const v = (e.currentTarget as HTMLSelectElement).value;
  const pos = player?.position();
  gridAt = v && pos ? { chapter: pos.chapter, startBar: Number(v), into: 0, seed: pos.segment.piece.seed } : null;
});
for (const [id, by] of [['#grid-back', -GRID_BARS], ['#grid-on', GRID_BARS]] as const) {
  $(id).addEventListener('click', () => {
    const pos = player?.position();
    if (!pos) return;
    // (From what is playing, its section stops to be looked at.)
    gridAt ??= { chapter: pos.chapter, startBar: pos.section.startBar, into: Math.floor((pos.pieceBar - pos.section.startBar) / GRID_BARS) * GRID_BARS, seed: pos.segment.piece.seed };
    gridAt.into += by;
    $<HTMLSelectElement>('#grid-section').value = String(gridAt.startBar);
  });
}
(function gridLoop() {
  if (!$('#panel-advanced').hidden && $<HTMLDetailsElement>('#lid').open) {
    drawLanes();
    const place = gridPlace();
    gridView.draw(place && { ...place, locked: locked() });
  }
  nextFrame(gridLoop);
})();

function setBrush(sign: number): void {
  noiseView.brush = sign;
  $('#brush-tight').setAttribute('aria-checked', String(sign < 0));
  $('#brush-loose').setAttribute('aria-checked', String(sign > 0));
}
$('#brush-tight').addEventListener('click', () => setBrush(-1));
$('#brush-loose').addEventListener('click', () => setBrush(1));
$('#map-clear').addEventListener('click', () => {
  NOISE_MAP.paint.clear();
  noiseMapChanged();
});
$('#map-reroll').addEventListener('click', () => {
  NOISE_MAP.reroll++;
  noiseMapChanged();
  say('A new roll of the noise map: the playing follows now, the composer’s choices from the next time round.', 5000);
});
$<HTMLInputElement>('#map-scale').addEventListener('input', (e) => {
  NOISE_MAP.scale = 2 ** Number((e.target as HTMLInputElement).value);
  $('#map-scale-value').textContent = `×${NOISE_MAP.scale >= 1 ? NOISE_MAP.scale : NOISE_MAP.scale.toFixed(2).replace(/0$/, '')}`;
  noiseMapChanged();
});

// ---- The road view (step 26) ------------------------------------------------------------------------------------


function setView(v: View): void {
  // (On a slow device there are only the bars; the choice for a faster day is kept.)
  if (slow) v = 'timeline';
  view = v;
  try {
    if (!slow) localStorage.setItem('kumobeat.view', v);
  } catch {
    // Not remembered.
  }
  $('#road').hidden = v !== 'road';
  $('#timeline').hidden = v !== 'timeline';
  // The drive centre: the styles as turnings either side of the road, in place of the list below.
  // (A slow device's bars sit in the drive centre as the road would: its styles and playlist are there.)
  const driving = v === 'road' || slow;
  $('#turns-left').hidden = !driving;
  $('#turns-right').hidden = !driving;
  $('#styles-section').hidden = driving;
  document.querySelector('.stage-row')!.classList.toggle('driving', driving);
  for (const b of document.querySelectorAll<HTMLButtonElement>('.view-switch button')) b.setAttribute('aria-checked', String(b.dataset.view === v));
  if (!player?.playing) drawIdle();
}
for (const b of document.querySelectorAll<HTMLButtonElement>('.view-switch button')) b.addEventListener('click', () => setView(b.dataset.view as View));
document.addEventListener('keydown', (e) => {
  if ((e.key === 'v' || e.key === 'V') && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.ctrlKey || e.metaKey || e.altKey)) setView(view === 'road' ? 'timeline' : 'road');
});

/** What the road shows: the bars from just behind to the horizon, their scenery and weather, and the signs. */
let roadSigns: RoadSign[] = [];
function drawRoadView(pos: NonNullable<ReturnType<LivePlayer['position']>>, plan: (t: number) => ReturnType<LivePlayer['planAt']>): void {
  const tick = pos.tick;
  const at = tick / BAR;
  const first = Math.max(0, Math.floor(at) - 1);
  const bars: RoadBar[] = [];
  const signs: RoadSign[] = [];
  let prev = plan(first * BAR - 1);
  for (let bar = first; bar <= Math.floor(at) + AHEAD + 1; bar++) {
    const p = plan(bar * BAR);
    if (!p) {
      if (bars.length) bars.push({ ...bars[bars.length - 1]!, bar });
      continue;
    }
    const intent = p.composition.intent;
    const t = p.pieceBar * BAR;
    const scene = p.composition.sketch.scene ?? 'motorway';
    const phase: RoadBar['phase'] = p.building ? 'build' : p.section.kind === 'drop' || (fullHook(p.section) && p.section.kind !== 'break') ? 'drop' : p.section.kind === 'build' ? 'build' : 'groove';
    bars.push({ bar, scene, look: lookOf(p.segment.piece.family.id), phase, energy: intent.at(t, 'energy'), mood: intent.at(t, 'mood'), warmth: intent.at(t, 'warmth'), space: intent.at(t, 'space'), grit: intent.at(t, 'grit') });
    if (prev && bar > first) {
      const prevScene = prev.composition.sketch.scene ?? 'motorway';
      if (p.segment.piece !== prev.segment.piece) signs.push({ bar, text: p.segment.piece.family.id !== prev.segment.piece.family.id ? `${p.segment.piece.family.name} ▸` : 'A new piece', kind: 'piece' });
      else if (scene !== prevScene) signs.push({ bar: Math.max(first + 1, bar - 2), text: `${SCENES[scene].name} ▸`, kind: 'exit' });
      else if (p.chapter !== prev.chapter) signs.push({ bar, text: `Round ${p.chapter + 1}`, kind: 'section' });
      else if (p.section.id !== prev.section.id) signs.push({ bar, text: p.building ? 'Build' : (SECTION_NAMES[p.section.template] ?? p.section.template), kind: 'section' });
    }
    prev = p;
  }
  // Something asked for, in place of what was signposted there.
  for (const p of pending) {
    const bar = Math.round(p.tick / BAR);
    for (let i = signs.length - 1; i >= 0; i--) if (signs[i]!.bar === bar) signs.splice(i, 1);
    signs.push({ bar, text: `▸ ${p.text.charAt(0)}${p.text.slice(1).toLowerCase()}`, kind: 'ask' });
  }
  roadSigns = signs;
  const meter = pos.composition.sketch.meter?.name;
  const steer = map.position && map.target ? Math.max(-1, Math.min(1, (map.target.x - map.position.x) * 4)) : 0;
  if (view === 'road') drawRoad($<HTMLCanvasElement>('#road'), { at, beats: meter === '3/4' ? 3 : meter === '6/8' ? 2 : 4, bars, signs, steer, seed: pos.segment.piece.seed % 1000 });
}

/** Before Play: the road at rest, at dusk, waiting. */
function drawRoadIdle(): void {
  const canvas = $<HTMLCanvasElement>('#road');
  const bars: RoadBar[] = Array.from({ length: AHEAD + 3 }, (_, i) => ({ bar: i - 1, scene: 'motorway', phase: 'groove', energy: 0.3, mood: 0.45, warmth: 0.65, space: 0.6, grit: 0 }));
  drawRoad(canvas, { at: 0.001, beats: 4, bars, signs: [{ bar: 3, text: 'Press Play', kind: 'section' }], steer: 0, seed: 7 });
}

setView(view);
{
  let known = false;
  try {
    known = lite && localStorage.getItem('kumobeat.slow') === '1';
  } catch {
    // By its cores, then.
  }
  const cores = Number(new URLSearchParams(location.search).get('cores')) || navigator.hardwareConcurrency;
  if (known || tooFewCores(cores)) goSlow();
}
// At rest, the road is drawn again when its size changes (the page settling, the window resized).
// (On the next frame: drawing here changes the canvas, and so what is being observed.)
new ResizeObserver(() => {
  requestAnimationFrame(() => {
    if (!player?.playing) drawIdle();
  });
}).observe($('#road'));

// ---- The drive centre: turnings and the dashboard ------------------------------------------------------------------

/** Styles put on the playlist, or taken off it. */
function setPlaylist(ids: string[], on: boolean): void {
  for (const id of ids) {
    if (on) offPlaylist.delete(id);
    else offPlaylist.add(id);
  }
  try {
    localStorage.setItem('kumobeat.offPlaylist', JSON.stringify([...offPlaylist]));
  } catch {
    // For this visit only.
  }
  renderTurns();
  // What's next, if it has just come off.
  if (offPlaylist.has(upNext) && upNext !== familyId) {
    chooseNext();
    readyNext();
    renderTracks(true);
  }
  const n = playlistNow()?.size ?? Object.keys(FAMILIES).length;
  const none = Object.keys(FAMILIES).every((id) => offPlaylist.has(id));
  say(none ? 'Nothing is on your playlist, so Surprise me plays anything.' : `Your playlist: ${n} of ${Object.keys(FAMILIES).length} styles${surprise ? '' : ' (Surprise me plays from it)'}.`, 4000);
}

function renderTurns(): void {
  // The style groups either side of the road: darker and earthier to the left, brighter to the right. (Here, not at
  // the top level: the styles are first drawn before the end of this file has run.)
  const TURNS: { side: 'left' | 'right'; groups: (typeof GROUPS)[number][] }[] = [
    { side: 'left', groups: ['Hip-hop', 'Mellow', 'Guitar bands', 'Folk'] },
    { side: 'right', groups: ['Dance', 'Soul & funk', 'Pop & global', 'Classical'] },
  ];
  for (const { side, groups } of TURNS) {
    const box = $(`#turns-${side}`);
    box.innerHTML = '';
    for (const group of groups) {
      const mine = Object.values(FAMILIES).filter((f) => f.group === group);
      const g = document.createElement('div');
      g.className = 'turn-group';
      const open = openGroups.get(group) ?? mine.some((f) => f.id === familyId);
      g.classList.toggle('open', open);
      const head = document.createElement('div');
      head.className = 'turn-head';
      const name = document.createElement('button');
      name.type = 'button';
      name.className = 'turn-group-name';
      const on = mine.filter((f) => !offPlaylist.has(f.id)).length;
      name.innerHTML = `<span class="turn-fold" aria-hidden="true">${open ? '▾' : '▸'}</span> ${group} <span class="turn-count">${on === mine.length ? mine.length : `${on}/${mine.length}`}</span>`;
      name.setAttribute('aria-expanded', String(open));
      name.title = open ? 'Fold this group away' : 'Show this group’s styles';
      name.addEventListener('click', () => {
        openGroups.set(group, !open);
        renderTurns();
      });
      const all = document.createElement('button');
      all.type = 'button';
      all.className = 'turn-tick';
      all.dataset.group = group;
      const state = on === mine.length ? 'true' : on ? 'mixed' : 'false';
      all.setAttribute('role', 'checkbox');
      all.setAttribute('aria-checked', state);
      all.setAttribute('aria-label', `${group}: all on your playlist`);
      all.title = state === 'true' ? `Take all of ${group} off your playlist` : `Put all of ${group} on your playlist`;
      all.addEventListener('click', () => setPlaylist(mine.map((f) => f.id), state !== 'true'));
      head.append(all, name);
      g.append(head);
      const list = document.createElement('div');
      list.className = 'turn-list';
      for (const f of mine) {
        const row = document.createElement('div');
        row.className = 'turn-row';
        const tick = document.createElement('button');
        tick.type = 'button';
        tick.className = 'turn-tick';
        tick.dataset.playlist = f.id;
        const listed = !offPlaylist.has(f.id);
        tick.setAttribute('role', 'checkbox');
        tick.setAttribute('aria-checked', String(listed));
        tick.setAttribute('aria-label', `${f.name}: on your playlist`);
        tick.title = listed ? `${f.name} is on your playlist: press to leave it off (Surprise me and the DJ set won't choose it)` : `${f.name} is off your playlist: press to put it on`;
        tick.addEventListener('click', () => setPlaylist([f.id], !listed));
        row.classList.toggle('off', !listed);
        row.append(tick, turnButton(f.id, f.name, f.description));
        list.append(row);
      }
      g.append(list);
      box.append(g);
    }
    if (side === 'right') {
      const g = document.createElement('div');
      g.className = 'turn-group';
      const on = playlistNow()?.size ?? Object.keys(FAMILIES).length;
      g.append(turnButton('surprise', on === Object.keys(FAMILIES).length ? 'Surprise me ✦' : `Surprise me ✦ ${on} styles`, SURPRISE_TITLE));
      box.append(g);
    }
  }
  markSkipped();
}

function turnButton(id: string, label: string, title: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'turn';
  b.textContent = label;
  b.title = title;
  b.dataset.style = id;
  b.setAttribute('aria-pressed', String(id === 'surprise' ? surprise : id === familyId));
  if (id === 'surprise') {
    b.classList.add('surprise');
    const tick = document.createElement('span');
    tick.className = 'tick';
    tick.setAttribute('aria-hidden', 'true');
    b.prepend(tick);
  }
  // Taking a turning is choosing the style (Surprise me: the next tracks picked for you).
  b.addEventListener('click', () => chooseStyle(id));
  return b;
}

/** A lever as a dial: setting it is the same as moving its slider. */
const lever = (id: string) => ({
  get: () => Number($<HTMLInputElement>(id).value),
  set: (v: number) => {
    const input = $<HTMLInputElement>(id);
    input.value = String(v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  },
});

const dials: Dial[] = [
  new Dial({
    label: 'Energy',
    ends: ['calm', 'intense'],
    title: 'The energy: the needle follows the piece until you turn it; Let go hands it back (or tick “follow the piece”)',
    get: () => Number($<HTMLInputElement>('#energy').value),
    set: (v) => {
      // Taking the wheel: the energy no longer follows the piece.
      const follow = $<HTMLInputElement>('#follow');
      if (follow.checked) {
        follow.checked = false;
        follow.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const input = $<HTMLInputElement>('#energy');
      input.disabled = false;
      input.value = String(v);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    },
    live: () => {
      if (!$<HTMLInputElement>('#follow').checked) return null;
      const pos = player?.playing ? player.position() : null;
      return pos ? pos.composition.intent.at(pos.pieceBar * BAR + (pos.tick % BAR), 'energy') : 0;
    },
  }),
  new Dial({ label: 'Mood', ends: ['dark', 'bright'], title: 'Dark to bright: night to day on the road', ...lever('#mood') }),
  new Dial({ label: 'Richness', ends: ['stripped', 'rich'], title: 'Stripped back to the groove, or rich: fuller chords, more comping, ornaments and fills', ...lever('#richness') }),
  new Dial({ label: 'Earth ↔ Air', ends: ['earth', 'air'], title: 'Earth: gritty, driven and close. Air: wide, floating, long echoes', ...lever('#element') }),
  new Dial({ label: 'Variation', ends: ['exact', 'loose'], title: 'How much each hit differs, like a live player', ...lever('#variation') }),
  new Dial({ label: 'Each time round', ends: ['same', 'grows'], title: 'When the piece comes round again: much the same, or new chords, a new shape, a lift', ...lever('#evolve') }),
];
for (const d of dials) $('#dash').append(d.element);
(function dashLoop() {
  // (Only while Advanced is open.)
  if (!$('#panel-advanced').hidden) for (const d of dials) d.update();
  nextFrame(dashLoop);
})();
renderTurns();

// ---- The track list ---------------------------------------------------------------------------------------------

let tracksDrawn = 0;
/** The tracks: the earlier ones, the one playing (its time and length), and what's up next. */
function renderTracks(force = false): void {
  const t = performance.now();
  if (!force && t - tracksDrawn < 500) return;
  tracksDrawn = t;
  const list = $('#tracks');
  const playing = !!player?.playing;
  $('#tracks-empty').hidden = tracks.length > 0;
  if (!playing || !tracks.length) $('#countdown').hidden = true;
  const shown = tracks.slice(-5);
  const now = shown[shown.length - 1];
  // (The rows are made again only when there is something new in them: a button made again under the pointer can't be
  // pressed. The time moves in the row that is there.)
  const key = JSON.stringify([playing, upNext, surprise, shown.map((x) => [x.n, x.stars, !!x.saved, x.kept, x === now ? 0 : x.played])]);
  if (key !== tracksKey) {
    tracksKey = key;
    list.replaceChildren(...shown.map((tr) => trackRow(tr, playing && tr === now)), ...(playing && upNext ? [nextRow()] : []));
  }
  if (!now) return;
  const secs = playing ? (trackClock() - now.since) / 1000 : (now.played ?? 0);
  const staying = !!player?.staying;
  const time = list.querySelector<HTMLElement>('.track.last .track-time');
  const text = playing ? `${clock(secs)} / ${staying ? 'staying' : clock(now.seconds)}` : clock(secs);
  if (time && time.textContent !== text) time.textContent = text;
  list.querySelector<HTMLElement>('.track-progress')?.style.setProperty('--done', `${Math.min(100, (100 * secs) / now.seconds).toFixed(1)}%`);
  // And on the road: the time left in this track.
  const countdown = $('#countdown');
  countdown.hidden = !playing;
  if (playing) {
    // (In full screen the style playing beside it.)
    const id = player?.position()?.segment.piece.family.id ?? familyId;
    $('#countdown .now-style').textContent = getFamily(id).name;
    $('#countdown .now-left').textContent = staying ? 'staying' : `−${clock(Math.max(0, now.seconds - secs))}`;
  }
}
let tracksKey = '';

/** A track's row: its name, its stars, Keep if it can be, its time. */
function trackRow(tr: Track, playing: boolean): HTMLElement {
  const li = document.createElement('li');
  li.className = `track ${playing ? 'now' : 'done'}${tr === tracks[tracks.length - 1] ? ' last' : ''}`;
  if (playing) li.setAttribute('aria-current', 'true');
  const span = (cls: string, text: string) => {
    const x = document.createElement('span');
    x.className = cls;
    x.textContent = text;
    return x;
  };
  const name = getFamily(tr.familyId).name;
  const stars = document.createElement('span');
  stars.className = 'stars';
  stars.setAttribute('role', 'group');
  stars.setAttribute('aria-label', `Stars for ${name}`);
  for (let k = 1; k <= 5; k++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'star';
    b.textContent = k <= (tr.stars ?? 0) ? '★' : '☆';
    b.title = `${k} star${k > 1 ? 's' : ''}${tr.stars === k ? ' (press to take back)' : ''}`;
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(tr.stars === k));
    b.addEventListener('click', () => rate(tr, k));
    stars.append(b);
  }
  li.append(span('track-n', String(tr.n)), span('track-name', name), stars);
  const keepIt = document.createElement('button');
  keepIt.type = 'button';
  keepIt.className = 'track-keep';
  keepIt.textContent = tr.kept ? '♥ Kept' : '♡ Keep';
  keepIt.title = tr.kept ? 'In the Kept list below' : `Keep ${name}: its notes and settings as it played`;
  keepIt.disabled = !!tr.kept;
  // (The one playing has Keep of its own, with where it has got to.)
  keepIt.hidden = playing || !tr.saved;
  keepIt.addEventListener('click', () => void keepTrack(tr));
  li.append(keepIt, span('track-time', clock(tr.played ?? 0)));
  if (playing) li.append(span('track-progress', ''));
  return li;
}

function nextRow(): HTMLElement {
  const li = document.createElement('li');
  li.className = 'track next';
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'track-go';
  b.title = 'Go to it now (N)';
  b.textContent = `Up next: ${surprise ? '✦ ' : ''}${getFamily(upNext).name}${surprise ? ' (a surprise)' : ''} ⏭`;
  b.addEventListener('click', () => $<HTMLButtonElement>('#next').click());
  li.append(b);
  return li;
}

(function tracksLoop() {
  renderTracks();
  autoNextWhenIdle();
  setTimeout(tracksLoop, 250);
})();

/** (The draw loop checks for the next track while the page is shown; this keeps the tracks moving when it isn't.) */
function autoNextWhenIdle(): void {
  if (document.hidden) autoNext();
}

// ---- The tabs: Listen and Advanced ----------------------------------------------------------------------------------

function setTab(tab: 'listen' | 'advanced'): void {
  $('#panel-listen').hidden = tab !== 'listen';
  $('#panel-advanced').hidden = tab !== 'advanced';
  $('#tab-listen').setAttribute('aria-selected', String(tab === 'listen'));
  $('#tab-advanced').setAttribute('aria-selected', String(tab === 'advanced'));
  try {
    localStorage.setItem('kumobeat.tab', tab);
  } catch {
    // Not remembered.
  }
  if (tab === 'advanced') drawMap(player?.playing ? player.position() : null);
  if (tab === 'listen' && !player?.playing) drawIdle();
}
$('#tab-listen').addEventListener('click', () => setTab('listen'));
$('#tab-advanced').addEventListener('click', () => setTab('advanced'));
try {
  setTab(localStorage.getItem('kumobeat.tab') === 'advanced' ? 'advanced' : 'listen');
} catch {
  setTab('listen');
}

// ---- Your mix: the balance of the rhythm, bass, lead and drums (20 Nov) -------------------------------------------

/**
 * The listener's mixer (the author: "mixer sliders or levels… you set them to where they really are when the song
 * plays, but the user can adjust the balance for themselves (probably +/- or ^/v buttons…) With a 'change' underneath
 * to do the switch out"). Each strip shows how loud its part is playing; ▲ and ▼ move it 1.5 dB in your mix (from
 * −12 to +6), kept for every piece to come and remembered in this browser.
 */
// (The answers have a level of their own, kept and learned as the others are, but no dial: by the Lead's on the road it was in
// the wrong place, the author, 25 Nov; automatic first.)
const GROUP_LIST: readonly MixGroup[] = ['rhythm', 'bass', 'lead', 'drums', 'answers'];
/** The dials as turned in the track being heard; the next starts at its style's own balance (src/app/mix.ts). */
let trims: Trims = {};
/** Where they were when it began (a kept piece's own), so only what is changed is learned; whose track it is. */
let trimsAtStart: Trims = {};
let mixFor: { style: string; run: number } = { style: '', run: -1 };
/** A kept piece's balance, waiting for it to be heard. */
let openedMix: { seed: number; trims: Trims } | null = null;
try {
  // (Kept for every style, until 25 Nov.)
  localStorage.removeItem('kumobeat.trims');
} catch {
  // Nothing to clear.
}

function setTrim(g: MixGroup, db: number): void {
  trims = { ...trims, [g]: toTrim(db) };
  player?.setTrims(heardTrims());
  showTrims();
}

/** What the listener has changed in this track. */
const mixChanges = (): Trims => Object.fromEntries(GROUP_LIST.map((g) => [g, (trims[g] ?? 0) - (trimsAtStart[g] ?? 0)])) as Trims;
/** The whole of a balance over the style's mix: what has been learned, and the dials. */
const mixNow = (): Trims => Object.fromEntries(GROUP_LIST.map((g) => [g, (learnedMix(mixFor.style || familyId)[g] ?? 0) + (trims[g] ?? 0)])) as Trims;
/** A balance as it is heard: a paused part silent. */
const silenced = (t: Trims): Trims => Object.fromEntries(GROUP_LIST.map((g) => [g, pausedParts.has(g as Group) ? -100 : (t[g] ?? 0)])) as Trims;
const heardTrims = (): Trims => silenced(mixNow());

/**
 * Another track is heard (or none, stopped): what was changed in the last is learned for its style, and the dials go back
 * to the new one's own.
 */
function rollMix(next: { style: string; seed: number; run: number } | null): void {
  const was = mixFor.style;
  const changes = mixChanges();
  const moved = was ? learnMix(was, changes) : [];
  // (Turned before anything played: the first track's.)
  const mine = next && openedMix?.seed === next.seed ? openedMix.trims : {};
  const before = was || !next || openedMix ? {} : trims;
  if (next) openedMix = null;
  trims = { ...before, ...mine };
  trimsAtStart = { ...mine };
  mixFor = next ? { style: next.style, run: next.run } : { style: '', run: -1 };
  if (next) player?.setTrims(heardTrims());
  showTrims();
  // (Only the dials are a new track's own: something else changed a moment ago is still the listener's, and undoable.)
  baseline = { ...baseline, Mix: { ...trims } };
  if (!moved.length) return;
  showTaste();
  const own = learnedMix(was);
  say(`${getFamily(was).name}: ${moved.map((g) => `${g} ${(own[g] ?? 0) > 0 ? '+' : (own[g] ?? 0) < 0 ? '−' : ''}${Math.abs(own[g] ?? 0)}`).join(', ')} is its balance for you now. The dials are back to the middle.`, 5000);
}
setInterval(() => {
  const pos = player?.playing ? player.position() : null;
  if (!pos || pos.run.startTime === mixFor.run) return;
  rollMix({ style: pos.segment.piece.family.id, seed: pos.segment.piece.seed, run: pos.run.startTime });
}, 250);

/** A part paused (24 Nov): silent until pressed again, whatever is playing; its dial keeps its place. For this visit. */
function pausePart(g: Group): void {
  if (pausedParts.has(g)) pausedParts.delete(g);
  else pausedParts.add(g);
  player?.setTrims(heardTrims());
  showTrims();
  say(pausedParts.has(g) ? `Without the ${g}: press ▶ to bring it back.` : `The ${g} is back.`, 3000);
}

function showTrims(): void {
  for (const strip of document.querySelectorAll<HTMLElement>('.mixer .strip[data-group]')) {
    const g = strip.dataset.group as Group;
    const off = pausedParts.has(g);
    strip.classList.toggle('paused', off);
    const b = strip.querySelector<HTMLButtonElement>('.strip-pause')!;
    // (Drawn: the pause and play characters come out as colour emoji on some devices.)
    b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${off ? 'M4 2.5 V13.5 L13.5 8 Z' : 'M3.5 2.5 H6.75 V13.5 H3.5 Z M9.25 2.5 H12.5 V13.5 H9.25 Z'}"/></svg>`;
    b.setAttribute('aria-label', off ? `Bring the ${g} back` : `Pause the ${g}`);
    b.setAttribute('aria-pressed', String(off));
    b.title = off ? `Bring the ${g} back` : `Pause the ${g}: hear the music without it`;
    const db = trims[g] ?? 0;
    strip.querySelector('.strip-db')!.textContent = db === 0 ? '0' : `${db > 0 ? '+' : '−'}${Math.abs(db)}`;
    strip.querySelector<HTMLButtonElement>('.trim-up')!.disabled = db >= TRIM_RANGE[1];
    strip.querySelector<HTMLButtonElement>('.trim-down')!.disabled = db <= TRIM_RANGE[0];
  }
}

for (const strip of document.querySelectorAll<HTMLElement>('.mixer .strip[data-group]')) {
  const g = strip.dataset.group as Group;
  strip.querySelector('.strip-pause')!.addEventListener('click', () => pausePart(g));
  strip.querySelector('.trim-up')!.addEventListener('click', () => setTrim(g, (trims[g] ?? 0) + TRIM_STEP));
  strip.querySelector('.trim-down')!.addEventListener('click', () => setTrim(g, (trims[g] ?? 0) - TRIM_STEP));
}
showTrims();

/** The meters: each strip's bar shows how loud its part is playing, on a −48…0 dB scale, falling back gently. */
const shown: Record<Group, number> = { rhythm: 0, bass: 0, lead: 0, drums: 0 };
(function meterLoop() {
  const p = player as LivePlayer | null;
  const m = p?.playing ? p.meters() : null;
  for (const strip of document.querySelectorAll<HTMLElement>('.mixer .strip[data-group]')) {
    const g = strip.dataset.group as Group;
    const rms = m?.[g] ?? 0;
    const level = rms > 0 ? Math.max(0, Math.min(1, (20 * Math.log10(rms) + 48) / 48)) : 0;
    shown[g] = Math.max(level, shown[g] - 0.02);
    const height = `${(shown[g] * 100).toFixed(1)}%`;
    const bar = strip.querySelector<HTMLElement>('.strip-meter > span')!;
    if (bar.style.height !== height) bar.style.height = height;
  }
  nextFrame(meterLoop);
})();

// ---- Full screen: just the road and the music (20 Nov) -----------------------------------------------------------

/** "Sometimes it would be good just to let the music play to the image of the driving car": the view fills the screen. */
function toggleFullScreen(): void {
  // The road and its dashboard together.
  const view = document.querySelector<HTMLElement>('#drive')!;
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  else void view.requestFullscreen().catch(() => say('Full screen isn’t available here.'));
}
// Pause (25 Nov, the author: full screen "needs a play and stop button, so I can stop it when the phone rings. And start it
// again when the call has finished"): the audio's clock stands still, so the same bar carries on afterwards, whatever was
// on its way included.
let holding = false;
async function hold(on: boolean): Promise<void> {
  if (!ctx || !player?.playing || holding || on === (heldAt !== null)) return;
  holding = true;
  try {
    if (on) {
      heldAt = performance.now();
      savePlace();
      player.hush(true);
      showHold();
      await new Promise((r) => setTimeout(r, 90));
      await ctx.suspend();
    } else {
      await ctx.resume();
      // The tracks' times take up where they were.
      const away = performance.now() - (heldAt ?? performance.now());
      for (const t of tracks) if (t.played === undefined) t.since += away;
      heldAt = null;
      player.hush(false);
    }
  } finally {
    holding = false;
    showHold();
  }
}
function showHold(): void {
  const b = $<HTMLButtonElement>('#hold');
  const playing = !!player?.playing;
  // (Out of full screen Play is there to start it.)
  b.hidden = !playing && !document.fullscreenElement;
  const go = !playing || heldAt !== null;
  const title = !playing ? 'Play' : heldAt !== null ? 'Carry on' : 'Pause: it carries on from here';
  b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${go ? 'M4 2.5 V13.5 L13.5 8 Z' : 'M3.5 2.5 H6.75 V13.5 H3.5 Z M9.25 2.5 H12.5 V13.5 H9.25 Z'}"/></svg>`;
  b.title = `${title}${document.fullscreenElement ? ' (Space)' : ''}`;
  b.setAttribute('aria-label', title);
  b.classList.toggle('held', heldAt !== null);
  $('#countdown').classList.toggle('held', heldAt !== null);
}
$('#hold').addEventListener('click', () => {
  if (player?.playing) void hold(heldAt === null);
  else $<HTMLButtonElement>('#play').click();
});
$('#full-screen').addEventListener('click', toggleFullScreen);
document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement;
  $('#full-screen').setAttribute('aria-pressed', String(on));
  document.body.classList.toggle('full-screen', on);
  showHold();
  // The road at full size at once, playing or not.
  if (!player?.playing) drawIdle();
});
document.addEventListener('keydown', (e) => {
  if ((e.key === 'f' || e.key === 'F') && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.ctrlKey || e.metaKey || e.altKey)) toggleFullScreen();
});

// ---- Tempo: the listener's own, from the mixer (20 Nov) ----------------------------------------------------------

/** "Add a tempo one too, so the user can adjust the BPM": ▲ ▼ in steps of 3%, gliding; the number goes back to 0. */
const TEMPO_STEP = 0.03;
// (Not restored from last time: that tempo was for a style no longer playing; each visit starts at the style's own.)
let tempoScale = 1;
/** What the listener's tempo for the style comes to: what has been learned of it, and the dial's turn from there. */
const tempoBase = (): number => learnedDials(dialsFor || familyId).tempo ?? 1;
const tempoNow = (): number => Math.max(0.8, Math.min(1.25, tempoBase() * tempoScale));

/** The tempo dial's turn (1: where the style starts); `whole`, as given, not in its steps. */
function setTempoScale(f: number, whole = false): void {
  // In steps of 3% from where the style starts (rounding from zero landed the first step on 2%).
  const turn = whole ? f : 1 + Math.round((f - 1) / TEMPO_STEP) * TEMPO_STEP;
  tempoScale = Math.max(0.8 / tempoBase(), Math.min(1.25 / tempoBase(), turn));
  if (Math.abs(tempoScale - 1) < 0.001) tempoScale = 1;
  player?.setTempoScale(tempoNow());
  showTempo();
}

/**
 * The tempo, variation and range dials belong to a track, as the volumes do (25 Nov): what was turned is learned for its
 * style, and the next starts at its own. (When the next track is prepared: it is composed and timed by them.)
 */
let dialsFor = '';
let dialSerial = 0;
const dialsAt = () => ({ tempo: tempoScale, variation: Number($<HTMLInputElement>('#variation').value), range: leadRange });
let dialsStart = { tempo: 1, variation: VARIATION, range: null as number | null };
function rollDials(next: string | null): void {
  // The lead back on Auto for the next track, unless it is fixed (27 Nov).
  if (next && !leadFixed && (leadMode !== 'style' || singerChoice)) {
    leadMode = 'style';
    singerChoice = null;
    pieceHook = null;
    showLeadMode();
  }
  const was = dialsFor;
  const at = dialsAt();
  if (was) {
    const turned: Dials = {
      ...(Math.abs(at.tempo / dialsStart.tempo - 1) > 0.005 ? { tempo: at.tempo / dialsStart.tempo } : {}),
      ...(Math.abs(at.variation - dialsStart.variation) > 0.01 ? { variation: at.variation } : {}),
      ...(at.range !== null && at.range !== dialsStart.range ? { range: at.range } : {}),
    };
    const moved = learnDials(was, turned);
    if (moved.length) {
      showTaste();
      say(`${getFamily(was).name} from now on, for you: ${dialWords(learnedDials(was), moved)}.`, 5000);
    }
  }
  dialsFor = next ?? '';
  dialSerial++;
  // (Turned before anything played: the first track's.)
  const early = !was && next;
  if (!early) {
    tempoScale = 1;
    leadRange = null;
  }
  const own = learnedDials(next ?? familyId).variation ?? VARIATION;
  if (!early || Math.abs(at.variation - VARIATION) < 0.01) $<HTMLInputElement>('#variation').value = String(own);
  // (As the slider has it: a step of its own isn't a change of the listener's.)
  dialsStart = { tempo: 1, variation: Math.abs(Number($<HTMLInputElement>('#variation').value) - own) < 0.051 ? Number($<HTMLInputElement>('#variation').value) : own, range: null };
  player?.setTempoScale(tempoNow(), true);
  showTempo();
  showLeadRange();
  baseline = { ...baseline, Tempo: tempoScale, Range: leadRange, Variation: $<HTMLInputElement>('#variation').value };
}

function showTempo(): void {
  const pct = Math.round((tempoScale - 1) * 100);
  $('#tempo-change').textContent = pct === 0 ? '0%' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`;
  $<HTMLButtonElement>('#tempo-up').disabled = tempoNow() >= 1.249;
  $<HTMLButtonElement>('#tempo-down').disabled = tempoNow() <= 0.801;
}
$('#tempo-up').addEventListener('click', () => setTempoScale(tempoScale + TEMPO_STEP));
$('#tempo-down').addEventListener('click', () => setTempoScale(tempoScale - TEMPO_STEP));
$('#tempo-bpm').addEventListener('click', () => setTempoScale(1));
showTempo();

/** The tempo shown as it plays (the beat a waltz or a jig is counted in), and a light on each beat. */
(function tempoLoop() {
  const p = player as LivePlayer | null;
  const pos = p?.playing ? p.position() : null;
  if (pos) {
    const sk = pos.composition.sketch;
    const raw = pos.run.bpm;
    // In 3/4 and 6/8 the run's tempo counts ticks; the style's own beat is shown.
    const bpm = sk.meter ? sk.meter.beatBpm * (raw / sk.bpm) : raw;
    const text = `${Math.round(bpm)} BPM`;
    if ($('#tempo-bpm').textContent !== text) $('#tempo-bpm').textContent = text;
    const beat = sk.meter?.name === '6/8' ? 1.5 * PPQ : PPQ;
    $('.beat-light').classList.toggle('on', pos.tick % beat < beat / 4);
  } else {
    $('.beat-light').classList.remove('on');
    if ($('#tempo-bpm').textContent !== '— BPM') $('#tempo-bpm').textContent = '— BPM';
  }
  nextFrame(tempoLoop);
})();

// ---- The strips as dials, two rows of four (24 Nov) -----------------------------------------------------------------

/** A level on a volume dial: from 22 dB under the whole mix (or nothing) to a little over as loud as all of it. */
// (To twelve over the whole: a part turned up to eleven from where most sit.)
const LEVEL_SPAN: [number, number] = [-24, 12];
const levelAt = (db: number) => Math.max(0, Math.min(1, (db - LEVEL_SPAN[0]) / (LEVEL_SPAN[1] - LEVEL_SPAN[0])));
/** Tempos on the tempo dial, BPM. */
const TEMPO_SPAN: [number, number] = [55, 185];
const tempoAt = (bpm: number) => Math.max(0, Math.min(1, Math.log(bpm / TEMPO_SPAN[0]) / Math.log(TEMPO_SPAN[1] / TEMPO_SPAN[0])));
{
  const mixer = $('#dashboard');
  /** The style whose own settings the dials show: the one heard, or about to be. */
  const styleNow = () => (player?.playing ? player.position()?.segment.piece.family.id : undefined) ?? familyId;
  /** The piece's own tempo (before the listener's change), in the beats it is counted in; a style's middle, stopped. */
  const ownTempo = () => {
    const pos = player?.playing ? player.position() : null;
    if (!pos) {
      const [a, b] = getFamily(familyId).tempo;
      return (a + b) / 2;
    }
    const sk = pos.composition.sketch;
    return sk.meter?.beatBpm ?? sk.bpm;
  };
  interface StripDial {
    strip: string;
    get(): number;
    set(v: number): void;
    /** Where its middle (or the style's own) is. */
    mark(): number;
    say(): string;
    step: number;
  }
  const slider = (id: string, event: 'input' | 'change') => ({
    get: () => Number($<HTMLInputElement>(id).value),
    set: (v: number) => {
      const el = $<HTMLInputElement>(id);
      el.value = String(v);
      el.dispatchEvent(new Event(event, { bubbles: true }));
    },
  });
  let settle = 0;
  let held: number | null = null;
  const all: StripDial[] = [
    // The volumes start where the style's own mix has each part (measured: app/balance.ts), and the listener's trim moves
    // them from there.
    ...(['rhythm', 'bass', 'lead', 'drums'] as Group[]).map((g): StripDial => {
      // (The style's own, and what has been learned of the listener's balance for it.)
      const own = () => {
        const b = BALANCE[styleNow()]?.[g] ?? null;
        return b === null ? null : b + (learnedMix(styleNow())[g] ?? 0);
      };
      return {
        strip: `[data-group="${g}"]`,
        get: () => (own() === null ? 0 : levelAt(own()! + (trims[g] ?? 0))),
        set: (v) => setTrim(g, LEVEL_SPAN[0] + v * (LEVEL_SPAN[1] - LEVEL_SPAN[0]) - (own() ?? -12)),
        mark: () => (own() === null ? 0 : levelAt(own()!)),
        say: () => `${trims[g] ?? 0} dB from where the style starts`,
        step: TRIM_STEP / (LEVEL_SPAN[1] - LEVEL_SPAN[0]),
      };
    }),
    { strip: '.tempo-strip', get: () => tempoAt(ownTempo() * tempoNow()), set: (v) => setTempoScale((TEMPO_SPAN[0] * (TEMPO_SPAN[1] / TEMPO_SPAN[0]) ** v) / (ownTempo() * tempoBase())), mark: () => tempoAt(ownTempo() * tempoBase()), say: () => `${Math.round(ownTempo() * tempoNow())} BPM`, step: TEMPO_STEP / Math.log(TEMPO_SPAN[1] / TEMPO_SPAN[0]) },
    { strip: '.variation-strip', ...slider('#variation-strip', 'input'), mark: () => learnedDials(dialsFor || familyId).variation ?? VARIATION, say: () => `${Math.round(100 * Number($<HTMLInputElement>('#variation-strip').value))}%`, step: 0.1 },
    {
      // (Told to the music when it stops moving: the range rebuilds the singer.)
      strip: '.range-strip',
      get: () => held ?? Number($<HTMLInputElement>('#lead-range').value),
      set: (v) => {
        held = v;
        clearTimeout(settle);
        settle = window.setTimeout(() => {
          slider('#lead-range', 'change').set(Math.round(v * 20) / 20);
          held = null;
        }, 250);
      },
      mark: () => leadRangeFor(getFamily(familyId)),
      say: () => `${Math.round(100 * (held ?? Number($<HTMLInputElement>('#lead-range').value)))}%`,
      step: 0.05,
    },
    { strip: '.feel-strip', ...slider('#dial', 'input'), mark: () => DIAL_REST, say: () => `${Math.round(100 * dial.level)}%`, step: 0.05 },
  ];
  const faces = all.map((d) => {
    const strip = mixer.querySelector<HTMLElement>(d.strip)!;
    const el = document.createElement('div');
    el.className = 'knob strip-knob';
    el.tabIndex = 0;
    el.setAttribute('role', 'slider');
    el.setAttribute('aria-label', strip.querySelector('.strip-name')?.textContent ?? 'How much you love it');
    el.setAttribute('aria-valuemin', '0');
    el.setAttribute('aria-valuemax', '100');
    const face = knobFace(66, 270);
    el.append(face.svg);
    (strip.querySelector('.strip-row') ?? strip.querySelector('.dial'))!.after(el);
    // (The volumes and tempo snap to their steps: an arrow or a notch moves one.)
    makeTurnable(el, { get: d.get, set: d.set, sweep: 270, step: d.step });
    return { d, el, face };
  });
  (function stripDials() {
    for (const { d, el, face } of faces) {
      const v = d.get();
      face.point(v);
      face.mark(d.mark());
      const said = d.say();
      // (Written only when they change: each writing costs the page, 25 Nov.)
      if (el.getAttribute('aria-valuetext') === said) continue;
      el.setAttribute('aria-valuenow', String(Math.round(100 * v)));
      el.setAttribute('aria-valuetext', said);
    }
    nextFrame(stripDials);
  })();
}

// ---- Undo and redo (step 16): the settings, your mix, the parts, the Kept list ----------------------------------------

/** Everything that can be set, as it stands. */
interface Settings {
  Mood: string;
  Energy: string | null;
  Variation: string;
  'Each time round': string;
  Richness: string;
  'Earth ↔ air': string;
  'Hook sound': string;
  Singing: string;
  'Lead sound': string;
  Lead: LeadMode;
  Singer: Singers | null;
  Range: number | null;
  Mix: Trims;
  Pause: Group[];
  Tempo: number;
  Parts: typeof pieceParts;
  'This piece’s lead': typeof pieceHook;
  'This piece’s voice': typeof pieceVoice;
}
const SETTING: Partial<Record<keyof Settings, string>> = {
  Mood: '#mood', Variation: '#variation', 'Each time round': '#evolve', Richness: '#richness', 'Earth ↔ air': '#element', 'Hook sound': '#hook', Singing: '#words', 'Lead sound': '#learned',
};
const value = (id: string) => $<HTMLInputElement | HTMLSelectElement>(id).value;
function settings(): Settings {
  const s = {
    ...Object.fromEntries(Object.entries(SETTING).map(([k, id]) => [k, value(id)])),
    Energy: $<HTMLInputElement>('#follow').checked ? null : value('#energy'),
    Lead: leadMode, Singer: singerChoice, Range: leadRange, Mix: trims, Pause: [...pausedParts], Tempo: tempoScale,
    Parts: pieceParts, 'This piece’s lead': pieceHook, 'This piece’s voice': pieceVoice,
  };
  return JSON.parse(JSON.stringify(s)) as Settings;
}

function applySettings(s: Settings): void {
  for (const [k, id] of Object.entries(SETTING)) $<HTMLInputElement | HTMLSelectElement>(id).value = String(s[k as keyof Settings]);
  $<HTMLInputElement>('#follow').checked = s.Energy === null;
  $<HTMLInputElement>('#energy').disabled = s.Energy === null;
  if (s.Energy !== null) $<HTMLInputElement>('#energy').value = s.Energy;
  leadMode = s.Lead;
  singerChoice = s.Singer;
  leadRange = s.Range;
  // (A piece's own, only while it is the one playing: they say which they belong to.)
  pieceParts = s.Parts;
  pieceHook = s['This piece’s lead'];
  pieceVoice = s['This piece’s voice'];
  trims = s.Mix ?? {};
  pausedParts.clear();
  for (const g of s.Pause) pausedParts.add(g);
  try {
    localStorage.setItem('kumobeat.leadMode', leadMode);
    if (singerChoice) localStorage.setItem('kumobeat.singer', singerChoice);
    else localStorage.removeItem('kumobeat.singer');
  } catch {
    // For this visit.
  }
  player?.setTrims(heardTrims());
  showTrims();
  showLeadMode();
  showLeadRange();
  if (tempoScale !== s.Tempo) setTempoScale(s.Tempo);
  if (player?.playing) void player.steer(steering());
  rebase();
}

/** What is set now is where changes are counted from (a new track's own settings aren't changes of the listener's). */
function rebase(): void {
  clearTimeout(settling);
  baseline = settings();
}
/** After something is pressed, turned or typed: what it changed, if anything, can be undone. */
function settleSoon(): void {
  clearTimeout(settling);
  settling = window.setTimeout(settle, 350);
}
function settle(): void {
  clearTimeout(settling);
  const now = settings();
  const was = baseline;
  const changed = (Object.keys(now) as (keyof Settings)[]).filter((k) => JSON.stringify(now[k] ?? null) !== JSON.stringify(was[k] ?? null));
  if (!changed.length) return;
  baseline = now;
  // (Only what it changed is put back, so what a new track set since is left alone.)
  // (The mix is a track's: undone in another, it is left alone.)
  const track = mixFor.run;
  const dialTrack = dialSerial;
  const put = (from: Settings) => applySettings({ ...settings(), ...Object.fromEntries(changed.filter((k) => (k !== 'Mix' || mixFor.run === track) && (!['Tempo', 'Variation', 'Range'].includes(k) || dialSerial === dialTrack)).map((k) => [k, from[k] ?? null])) } as Settings);
  history.did({ label: changed.join(', '), undo: () => put(was), redo: () => put(now) }, true);
}
for (const kind of ['input', 'change', 'click', 'pointerup', 'keyup', 'wheel'] as const) document.addEventListener(kind, settleSoon, { capture: true, passive: true });

async function undo(): Promise<void> {
  // (What was just turned, and hasn't settled yet, is what is undone.)
  settle();
  const label = await history.undo();
  say(label ? `Undone: ${label}.` : 'Nothing to undo.', 3000);
}
async function redo(): Promise<void> {
  const label = await history.redo();
  say(label ? `Done again: ${label}.` : 'Nothing to do again.', 3000);
}
showHistory();
rebase();
