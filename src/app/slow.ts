// Whether a device is too slow to run Kumobeat fully (25 Nov, the author: say so, "and turn off the drive option (just
// use the bars)"): known from the start by its processor, or found by how far the audio falls behind as it plays.

/** A computer with two cores or fewer: too slow for the drive from the start. (A browser that won't say is let off.) */
export const tooFewCores = (cores: number | undefined): boolean => cores !== undefined && cores > 0 && cores <= 2;

/** How long is looked back over, seconds; how many of those fell behind, and how much was lost, to be too slow. */
export const WINDOW = 30;
export const SLOW_SECONDS = 10;
export const SLOW_LOST_MS = 1500;

/** Each second's lag (ms, 0 when it kept up), newest last. A burst while a page loads, or one long gap, isn't enough. */
export function tooSlow(lags: number[]): boolean {
  const recent = lags.slice(-WINDOW);
  const slow = recent.filter((x) => x > 0);
  return slow.length >= SLOW_SECONDS && slow.reduce((a, b) => a + b, 0) >= SLOW_LOST_MS;
}
