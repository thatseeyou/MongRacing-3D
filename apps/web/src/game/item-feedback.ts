import type { ItemId, RaceEvent, RacerView } from '@mong-racing/shared';
export const itemLabels: Record<ItemId, string> = { wind: '순풍 부채', ink: '먹물 웅덩이', talisman: '종이 부적', wisp: '도깨비불', cloud: '구름 타기' };
export const itemSymbols: Record<ItemId, string> = { wind: '≋', ink: '●', talisman: '◇', wisp: '◆', cloud: '☁' };
const rejections: Record<string, string> = { NO_TARGET: '앞에 대상이 없어요 · 아이템 유지', COOLDOWN: '잠시 후 다시 사용하세요 · 아이템 유지', ENTITY_LIMIT: '효과 개체가 가득 찼어요 · 아이템 유지', EMPTY_ITEM: '보관 아이템이 없어요', ITEM_MISMATCH: '최신 보관 아이템을 확인하세요', NOT_RACING: '주행 중에 사용할 수 있어요' };
export function rejectionText(error: unknown): string {
  const text = error instanceof Error ? error.message : '';
  return Object.entries(rejections).find(([code]) => text.includes(`(${code})`))?.[1] ?? text;
}
export function effectLabels(player: RacerView, tick: number): string[] {
  return [tick < player.windUntilTick && '≋ 가속', tick < player.slowUntilTick && '▼ 감속',
    player.shieldCharges > 0 && tick < player.shieldUntilTick && '◇ 부적', tick < player.cloudUntilTick && '☁ 구름',
    tick < player.protectedUntilTick && '◎ 피격 보호', tick < player.airUntilTick && '⤒ 점프',
    player.draftCharge >= 0.3 && '» 슬립스트림'].filter((s): s is string => Boolean(s));
}
export class ItemFeedback {
  pending = false;
  notice = '';
  private until = 0;
  private raceId = '';
  private baseline = -1;
  private lastEventId = 0;
  restore(raceId: string, tick: number): void {
    if (raceId !== this.raceId) { this.raceId = raceId; this.lastEventId = 0; }
    this.baseline = tick; this.notice = ''; this.until = 0;
  }
  accept(raceId: string, eventId: number, tick: number, event: RaceEvent, self: string): boolean {
    if (raceId !== this.raceId || eventId <= this.lastEventId || tick < this.baseline) return false;
    this.lastEventId = eventId;
    if (event.kind === 'ITEM_GRANTED' && event.memberId === self) this.show(`${itemLabels[event.heldItem.itemId]} 획득`);
    if (event.kind === 'ITEM_USED' && event.memberId === self) this.show(`${itemLabels[event.itemId]} 사용`);
    if (event.kind === 'ITEM_USED' && event.targetId === self) this.show('◆ 도깨비불이 나를 추적해요!');
    if (event.kind === 'HIT' && event.targetId === self) this.show(`피격 · ${event.cause === 'obstacle' ? '장애물' : itemLabels[event.cause]} 감속`);
    if (event.kind === 'BLOCKED' && event.targetId === self) this.show('◇ 부적이 피해를 막았어요!');
    return true;
  }
  show(message: string, durationMs = 2200): void { this.notice = message; this.until = Date.now() + durationMs; }
  current(): string { return Date.now() < this.until ? this.notice : ''; }
}
