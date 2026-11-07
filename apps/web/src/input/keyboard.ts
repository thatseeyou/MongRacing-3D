export type Axis = -1 | 0 | 1;
const leftKeys = ['KeyA', 'ArrowLeft'];
const rightKeys = ['KeyD', 'ArrowRight'];

export function axisFromKeys(keys: ReadonlySet<string>): Axis {
  return (Number(rightKeys.some((key) => keys.has(key))) - Number(leftKeys.some((key) => keys.has(key)))) as Axis;
}

function editing(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest('input,textarea,select,[contenteditable="true"],[role="dialog"]'));
}

export class Keyboard {
  axis: Axis = 0;
  private keys = new Set<string>();
  private blocked = false;
  constructor(private neutral: () => void, private toggleSettings: () => void, private useItem: () => void = () => {}) {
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
    if (event.code === 'Escape' && !event.repeat) { event.preventDefault(); this.toggleSettings(); return; }
    if (this.blocked || editing(event.target) || document.hidden) return;
    if (event.code === 'Space') { event.preventDefault(); if (!event.repeat && !this.keys.has('Space')) this.useItem(); this.keys.add('Space'); return; }
    if (![...leftKeys, ...rightKeys].includes(event.code)) return;
    event.preventDefault();
    this.keys.add(event.code);
    this.axis = axisFromKeys(this.keys);
  };
  private keyup = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
    this.axis = axisFromKeys(this.keys);
  };
  clear = () => { this.keys.clear(); this.axis = 0; this.neutral(); };

  destroy() {
    this.clear();
    window.removeEventListener('keydown', this.keydown);
    window.removeEventListener('keyup', this.keyup);
    window.removeEventListener('blur', this.clear);
    document.removeEventListener('visibilitychange', this.visibility);
    document.removeEventListener('focusin', this.focus);
  }
}
