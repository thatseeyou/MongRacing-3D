import type { MemberView, RoomState } from '@mong-racing/shared';

export const DEFAULT_NAMES = ['구름 타는 여우', '별빛 나그네', '달빛 토끼', '꽃잎 바람', '안개 속 고래', '노을 사냥꾼', '반딧불 기사', '꿈결 고양이'];
const KEY = 'mong-racing:nickname';

export const isDefaultName = (name: string) => DEFAULT_NAMES.includes(name);

// Default names are never stored, so they cannot follow a player into another room and collide there.
export function savedName(): string | null {
  const name = localStorage.getItem(KEY);
  return name && !isDefaultName(name) ? name : null;
}

export function rememberName(name: string) {
  if (isDefaultName(name)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, name);
}

export function shuffledNames(seed: string): string[] {
  let state = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const random = () => { state = Math.imul(state ^ (state >>> 15), 2246822507) ^ Math.imul(state ^ (state >>> 13), 3266489909); return (state >>> 0) / 4294967296; };
  const names = [...DEFAULT_NAMES];
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [names[i], names[j]] = [names[j]!, names[i]!];
  }
  return names;
}

export function previewName(roomId?: string, memberCount = 0): string {
  return roomId ? shuffledNames(roomId)[memberCount % DEFAULT_NAMES.length]! : DEFAULT_NAMES[Math.floor(Math.random() * DEFAULT_NAMES.length)]!;
}

// Later joiners yield to earlier ones, so every member converges on a distinct default name.
export function uniqueDefaultName(room: RoomState, self: MemberView): string | null {
  if (!isDefaultName(self.nickname)) return null;
  const taken = new Set(room.members.filter(m => m.joinedOrder < self.joinedOrder).map(m => m.nickname));
  if (!taken.has(self.nickname)) return null;
  const order = shuffledNames(room.roomId);
  for (let i = 0; i < order.length; i++) {
    const name = order[(self.displayNumber - 1 + i) % order.length]!;
    if (!taken.has(name)) return name;
  }
  return null;
}
