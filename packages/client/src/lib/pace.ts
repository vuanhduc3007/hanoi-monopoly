/**
 * How well this device keeps up, measured while something moves on the board. Whatever draws tells
 * it the frames it got; a device that is late again and again gets a lighter table: fewer pieces in
 * the effects, and none of the decoration that runs all the time (styles.css, .light-table).
 */
const SLOW_FPS = 46;
const FINE_FPS = 52;
/** Late this many looks in a row: it is the device, not a hiccup. */
const LATE_LOOKS = 2;
/** Fine looks in a row before it gets everything back; twice as many every time it falls behind again. */
const FINE_LOOKS = 10;

export class Pace {
  light = false;
  private late = 0;
  private fine = 0;
  private need = FINE_LOOKS;

  constructor(private onChange: (light: boolean) => void = () => {}) {}

  /** One look: `frames` drawn in `ms`. */
  look(frames: number, ms: number): void {
    const fps = (frames * 1000) / ms;
    this.late = fps < SLOW_FPS ? this.late + 1 : 0;
    this.fine = fps > FINE_FPS ? this.fine + 1 : 0;
    if (!this.light && this.late >= LATE_LOOKS) this.set(true);
    else if (this.light && this.fine >= this.need) {
      this.need *= 2;
      this.set(false);
    }
  }

  private set(light: boolean): void {
    this.light = light;
    this.late = this.fine = 0;
    this.onChange(light);
  }
}

export const pace = new Pace((light) => document.documentElement.classList.toggle('light-table', light));
