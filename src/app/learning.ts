// Playing around (1 Dec, the author: "a 'Playing around' tickbox so that I can experiment without updating the learnt
// preferences"). While it is ticked nothing is learnt: no responses, stars or thumbs are stored, no rejections, and the
// dials and the balance left at a track's end don't move the style's own. What was learnt before is still used. Kept
// for the tab (sessionStorage), so a reload carries on playing around and a new visit starts learning again.

const KEY = 'kumobeat.playingAround';

let on = false;
try {
  on = globalThis.sessionStorage?.getItem(KEY) === '1';
} catch {
  // Learning, then.
}

/** Whether what the listener does now is learnt. */
export const learning = (): boolean => !on;

export function playAround(yes: boolean): void {
  on = yes;
  try {
    if (yes) globalThis.sessionStorage?.setItem(KEY, '1');
    else globalThis.sessionStorage?.removeItem(KEY);
  } catch {
    // For this page.
  }
}
