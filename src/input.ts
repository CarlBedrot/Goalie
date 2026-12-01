// Keyboard controls (desktop). Touch is handled in main.ts as tap-to-move on the game canvas.

import type { Dir } from './world';

export type Btn = 'a' | 'b' | 'start' | 'select';

const KEY_DIR: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};
const KEY_BTN: Record<string, Btn> = {
  z: 'a',
  ' ': 'a',
  x: 'b',
  Escape: 'b',
  Enter: 'start',
  Shift: 'select',
};

export class Input {
  private keyDirs: Dir[] = [];
  private held = new Set<Btn>();
  private pressed = new Set<Btn>();
  /** Called on every key press (audio needs a user gesture before it can play). */
  onGesture: () => void = () => {};

  constructor() {
    const typing = (e: Event) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
    };
    const keyOf = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    window.addEventListener('keydown', (e) => {
      if (typing(e)) return;
      const k = keyOf(e);
      const dir = KEY_DIR[k];
      const btn = KEY_BTN[k];
      if (dir) {
        if (!this.keyDirs.includes(dir)) this.keyDirs.push(dir);
        e.preventDefault();
      } else if (btn && !e.repeat) {
        this.press(btn);
        e.preventDefault();
      }
      this.onGesture();
    });
    window.addEventListener('keyup', (e) => {
      const k = keyOf(e);
      const dir = KEY_DIR[k];
      if (dir) this.keyDirs = this.keyDirs.filter((d) => d !== dir);
      const btn = KEY_BTN[k];
      if (btn) this.held.delete(btn);
    });
    window.addEventListener('blur', () => {
      this.keyDirs = [];
      this.held.clear();
    });
  }

  /** Also used by touch: a tap while a text box is open counts as pressing A. */
  press(btn: Btn): void {
    this.held.add(btn);
    this.pressed.add(btn);
  }

  release(btn: Btn): void {
    this.held.delete(btn);
  }

  dir(): Dir | null {
    return this.keyDirs[this.keyDirs.length - 1] ?? null;
  }

  isHeld(btn: Btn): boolean {
    return this.held.has(btn);
  }

  /** True once per press. */
  take(btn: Btn): boolean {
    return this.pressed.delete(btn);
  }

  clearPresses(): void {
    this.pressed.clear();
  }
}
