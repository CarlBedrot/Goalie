// Keyboard and on-screen buttons, merged into one simple game-pad.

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
  private touchDir: Dir | null = null;
  private held = new Set<Btn>();
  private pressed = new Set<Btn>();
  /** Called on the first user gesture (audio needs one) and on each button press. */
  onGesture: () => void = () => {};

  constructor(dpad: HTMLElement, buttons: NodeListOf<HTMLElement>) {
    const typing = (e: Event) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
    };
    window.addEventListener('keydown', (e) => {
      if (typing(e)) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const dir = KEY_DIR[k];
      const btn = KEY_BTN[k];
      if (dir) {
        if (!this.keyDirs.includes(dir)) this.keyDirs.push(dir);
        e.preventDefault();
      } else if (btn && !e.repeat) {
        this.down(btn);
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const dir = KEY_DIR[k];
      if (dir) this.keyDirs = this.keyDirs.filter((d) => d !== dir);
      const btn = KEY_BTN[k];
      if (btn) this.held.delete(btn);
    });
    window.addEventListener('blur', () => {
      this.keyDirs = [];
      this.touchDir = null;
      this.held.clear();
    });

    buttons.forEach((el) => {
      const btn = el.dataset.btn as Btn;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        el.classList.add('on');
        this.down(btn);
        navigator.vibrate?.(8);
      });
      const up = () => {
        el.classList.remove('on');
        this.held.delete(btn);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    // The d-pad is one element: the direction comes from where the finger is relative to its centre.
    const setFromPointer = (e: PointerEvent) => {
      const r = dpad.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const dead = r.width * 0.08;
      let dir: Dir | null = null;
      if (Math.hypot(dx, dy) > dead) {
        dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      }
      if (dir !== this.touchDir && dir) navigator.vibrate?.(5);
      this.touchDir = dir;
      dpad.dataset.dir = dir ?? '';
    };
    dpad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dpad.setPointerCapture(e.pointerId);
      this.onGesture();
      setFromPointer(e);
    });
    dpad.addEventListener('pointermove', (e) => {
      if (dpad.hasPointerCapture(e.pointerId)) setFromPointer(e);
    });
    const release = () => {
      this.touchDir = null;
      dpad.dataset.dir = '';
    };
    dpad.addEventListener('pointerup', release);
    dpad.addEventListener('pointercancel', release);
    dpad.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private down(btn: Btn) {
    this.onGesture();
    this.held.add(btn);
    this.pressed.add(btn);
  }

  dir(): Dir | null {
    return this.touchDir ?? this.keyDirs[this.keyDirs.length - 1] ?? null;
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
