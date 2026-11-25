// Undo and redo (step 16): what was done, each knowing how to be undone and done again. Changes of the same thing close
// together (a dial being turned) are one.

export interface Done {
  label: string;
  undo(): void | Promise<void>;
  redo(): void | Promise<void>;
}

export const MERGE_MS = 1500;

export class History {
  private past: (Done & { at: number })[] = [];
  private future: Done[] = [];

  constructor(
    private readonly changed: () => void = () => {},
    private readonly now: () => number = () => performance.now(),
    private readonly most = 100,
  ) {}

  did(d: Done, merge = false): void {
    const last = this.past[this.past.length - 1];
    const t = this.now();
    if (merge && last && last.label === d.label && t - last.at < MERGE_MS && !this.future.length) {
      this.past[this.past.length - 1] = { ...d, undo: last.undo, at: t };
    } else {
      this.past.push({ ...d, at: t });
      if (this.past.length > this.most) this.past.shift();
    }
    this.future = [];
    this.changed();
  }

  /** Undo the last thing; its label, or null with nothing to undo. */
  async undo(): Promise<string | null> {
    const d = this.past.pop();
    if (!d) return null;
    this.future.push(d);
    await d.undo();
    this.changed();
    return d.label;
  }

  async redo(): Promise<string | null> {
    const d = this.future.pop();
    if (!d) return null;
    this.past.push({ ...d, at: -Infinity });
    await d.redo();
    this.changed();
    return d.label;
  }

  /** What would be undone, and done again. */
  get next(): { undo: string | null; redo: string | null } {
    return { undo: this.past[this.past.length - 1]?.label ?? null, redo: this.future[this.future.length - 1]?.label ?? null };
  }
}
