/** What happens to the other series while one is selected. */
export type SelectMode = "highlight" | "isolate";

/** What `options.seriesInteraction` accepts besides `true` and `false`. */
export interface SeriesInteractionOptions {
  /** Legend entries are buttons. Default true. */
  enabled?: boolean;
  /** `highlight` fades the other series, `isolate` hides them. Default "highlight". */
  mode?: SelectMode;
  /** Opacity of the other series in `highlight` mode, 0 to 1. Without it `--charts-dim-opacity` decides, 0.18. */
  dimOpacity?: number;
  /** A click on the selected entry shows all series again. Default true. */
  toggleOff?: boolean;
}

/** The legend entry that is selected. */
export interface SeriesSelection {
  /** Name of the series, the row, or the group. */
  label: string;
  /** Its place in the legend. */
  index: number;
}

const NEAR = 0.012;

export class Selection {
  enabled = true;
  mode: SelectMode = "highlight";
  toggleOff = true;
  dim = 0.18;
  index = -1;
  last = -1;
  private key: { name: string; nth: number } | null = null;
  private weights: number[] | null = null;
  private names: readonly string[] = [];

  configure(options: boolean | SeriesInteractionOptions | undefined): void {
    const given = typeof options === "object" && options !== null ? options : {};
    this.enabled = options !== false && given.enabled !== false;
    this.mode = given.mode === "isolate" ? "isolate" : "highlight";
    this.toggleOff = given.toggleOff !== false;
  }

  get current(): SeriesSelection | null {
    return this.index < 0 ? null : { label: this.names[this.index], index: this.index };
  }

  get solo(): number {
    return this.mode === "isolate" ? this.index : -1;
  }

  hides(s: number): boolean {
    return s >= 0 && this.index >= 0 && this.mode === "isolate" && s !== this.index;
  }

  of(s: number): number {
    if (s < 0) return 1;
    return this.weights?.[s] ?? this.goal(s);
  }

  private goal(s: number): number {
    if (this.index < 0 || s === this.index) return 1;
    return this.mode === "isolate" ? 0 : this.dim;
  }

  choose(index: number): void {
    const next = index >= 0 && index < this.names.length ? index : -1;
    if (next === this.index) return;
    this.weights = this.names.map((_, s) => this.of(s));
    this.index = next;
    if (next < 0) {
      this.key = null;
      return;
    }
    this.last = next;
    const name = this.names[next];
    let nth = 0;
    for (let i = 0; i < next; i++) if (this.names[i] === name) nth++;
    this.key = { name, nth };
  }

  follow(names: readonly string[]): boolean {
    this.names = names;
    if (!this.key) return false;
    const { name, nth } = this.key;
    let index = names.indexOf(name);
    for (let i = 0; i < nth && index >= 0; i++) index = names.indexOf(name, index + 1);
    if (index !== this.index) this.weights = null;
    this.index = index;
    if (index >= 0) this.last = index;
    if (index >= 0 || names.length === 0) return false;
    this.key = null;
    return true;
  }

  change(work: () => void): void {
    const weights = this.names.map((_, s) => this.of(s));
    work();
    this.weights = weights;
  }

  settle(): void {
    this.weights = null;
  }

  step(dt: number, duration: number): boolean {
    const { weights } = this;
    if (!weights) return false;
    const pull = duration > 0 ? 1 - Math.exp((-dt * 4) / duration) : 1;
    let moving = false;
    for (let s = 0; s < weights.length; s++) {
      const goal = this.goal(s);
      const next = weights[s] + (goal - weights[s]) * pull;
      const near = Math.abs(goal - next) < NEAR;
      weights[s] = near ? goal : next;
      if (!near) moving = true;
    }
    if (!moving) this.weights = null;
    return moving;
  }
}
