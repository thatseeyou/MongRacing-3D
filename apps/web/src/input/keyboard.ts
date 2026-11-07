export type Axis = -1 | 0 | 1;
const leftKeys = ['KeyA', 'ArrowLeft'];
const rightKeys = ['KeyD', 'ArrowRight'];
const upKeys = ['KeyW', 'ArrowUp'];
const downKeys = ['KeyS', 'ArrowDown'];
const driveKeys = [...leftKeys, ...rightKeys, ...upKeys, ...downKeys];

const pair = (keys: ReadonlySet<string>, plus: string[], minus: string[]) =>
  (Number(plus.some((key) => keys.has(key))) - Number(minus.some((key) => keys.has(key)))) as Axis;
export const axisFromKeys = (keys: ReadonlySet<string>): Axis => pair(keys, rightKeys, leftKeys);
export const throttleFromKeys = (keys: ReadonlySet<string>): Axis => pair(keys, upKeys, downKeys);

function editing(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest('input,textarea,select,[contenteditable="true"],[role="dialog"]'));
}

export type KeyActions = { neutral: () => void; toggleSettings: () => void; useItem: () => void; jump: () => void };

export class Keyboard {
  axis: Axis = 0;
  throttle: Axis = 0;
  private keys = new Set<string>();
  private blocked = false;
  private presses: Record<string, () => void>;
  constructor(private actions: KeyActions) {
    this.presses = { Space: actions.jump, KeyB: actions.useItem };
    window.addEventListener('keydown', this.keydown);
    window.addEventListener('keyup', this.keyup);
    window.addEventListener('blur', this.clear);
    document.addEventListener('visibilitychange', this.visibility);
    document.addEventListener('focusin', this.focus);
  }

  setBlocked(blocked: boolean) { this.blocked = blocked; if (blocked) this.clear(); }
  private visibility = () => { if (document.hidden) this.clear(); };
  private focus = (event: FocusEvent) => { if (editing(event.target)) this.clear(); };
  private keydown = (event: KeyboardEvent) => {
    if (event.code === 'Escape' && !event.repeat) { event.preventDefault(); this.actions.toggleSettings(); return; }
    if (this.blocked || editing(event.target) || document.hidden) return;
    const press = this.presses[event.code];
    if (press) { event.preventDefault(); if (!event.repeat && !this.keys.has(event.code)) press(); this.keys.add(event.code); return; }
    if (!driveKeys.includes(event.code)) return;
    event.preventDefault();
    this.keys.add(event.code);
    this.update();
  };
  private keyup = (event: KeyboardEvent) => { this.keys.delete(event.code); this.update(); };
  private update() { this.axis = axisFromKeys(this.keys); this.throttle = throttleFromKeys(this.keys); }
  clear = () => { this.keys.clear(); this.update(); this.actions.neutral(); };

  destroy() {
    this.clear();
    window.removeEventListener('keydown', this.keydown);
    window.removeEventListener('keyup', this.keyup);
    window.removeEventListener('blur', this.clear);
    document.removeEventListener('visibilitychange', this.visibility);
    document.removeEventListener('focusin', this.focus);
  }
}
