import { describe, expect, it } from 'vitest';
import {
  BALANCE, COURSES, COURSE_IDS, BalanceConfigSchema, CourseConfigSchema, ClientMessageSchema,
  ServerMessageSchema, SnapshotSchema, CreateRoomRequestSchema, validateGameConfig,
} from '../src/index';

const COURSE = COURSES['cloud-road'];

describe('공통 계약 검증', () => {
  const input = { v: 1, type: 'input', connectionId: 'connection', raceId: 'race', inputSeq: 1, axis: -1, throttle: 1, jump: false };

  it('의도만 담은 입력과 명세 명령을 수락한다', () => {
    expect(ClientMessageSchema.safeParse(input).success).toBe(true);
    expect(ClientMessageSchema.safeParse({
      v: 1, type: 'command', connectionId: 'connection', requestId: 'request', raceId: null,
      name: 'room.start', expectedRoomRevision: 1, payload: { mode: 'practice' },
    }).success).toBe(true);
  });

  it.each([
    { axis: 2 }, { axis: NaN }, { axis: Infinity }, { inputSeq: 0 }, { inputSeq: 1.5 }, { throttle: 2 }, { throttle: undefined }, { jump: 1 },
    { s: 1800 }, { v: 2 }, { type: 'finish' }, { inputSeq: Number.MAX_SAFE_INTEGER + 1 },
  ])('잘못된 입력 %j를 거부한다', (change) => {
    expect(ClientMessageSchema.safeParse({ ...input, ...change }).success).toBe(false);
  });

  it('명령별 payload, revision, raceId를 검증한다', () => {
    const command = { v: 1, type: 'command', connectionId: 'c', requestId: 'r', raceId: null,
      name: 'room.start', payload: { mode: 'practice' } };
    expect(ClientMessageSchema.safeParse(command).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ ...command, expectedRoomRevision: 0 }).success).toBe(true);
    expect(ClientMessageSchema.safeParse({ ...command, expectedRoomRevision: 0, payload: { mode: 'practice', speed: 100 } }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ ...command, name: 'practice.stop', payload: {} }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ ...command, name: 'practice.stop', raceId: 'race', payload: {} }).success).toBe(true);
  });

  it('서버 메시지에서도 알 수 없는 필드와 비유한 수를 거부한다', () => {
    const pong = { v: 1, type: 'pong', serverTimeMs: 1000, pingSeq: 1, clientTimeMs: 900 };
    expect(ServerMessageSchema.safeParse(pong).success).toBe(true);
    expect(ServerMessageSchema.safeParse({ ...pong, extra: 1 }).success).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...pong, serverTimeMs: Infinity }).success).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...pong, pingSeq: -1 }).success).toBe(false);
  });

  it('중첩 snapshot과 공개 참가자의 아이템 비공개 경계도 검증한다', () => {
    const player = {
      memberId: 'member', slot: 0, displayNumber: 1, nickname: '꿈나무', vehicleId: 'car',
      status: 'ACTIVE', connected: true, s: 0, d: 0, vS: 12, vD: 0, liveOrder: 1,
      finishTimeMs: null, finishRank: null, dnfReason: null, windUntilTick: 0, cloudUntilTick: 0,
      shieldUntilTick: 0, shieldCharges: 0, slowUntilTick: 0, slowMultiplier: 1, protectedUntilTick: 0,
      airUntilTick: 0, jumpReadyTick: 0, draftCharge: 0,
    };
    const snapshot = {
      raceId: 'race', snapshotId: 0, tick: 0, serverTimeMs: 1000, mode: 'practice',
      startAtMs: 1000, deadlineElapsedMs: 180000, players: [player], inks: [], wisps: [],
      self: { memberId: 'member', heldItem: { itemInstanceId: 'item', itemId: 'wind' },
        lastProcessedInputSeq: 0, consumedGateIds: [], nextItemUseTick: 0 },
    };
    expect(SnapshotSchema.safeParse(snapshot).success).toBe(true);
    expect(ServerMessageSchema.safeParse({ v: 1, type: 'race.snapshot', serverTimeMs: 1000, snapshot }).success).toBe(true);
    expect(SnapshotSchema.safeParse({ ...snapshot, players: [{ ...player, heldItem: snapshot.self.heldItem }] }).success).toBe(false);
    expect(SnapshotSchema.safeParse({ ...snapshot, players: [{ ...player, d: NaN }] }).success).toBe(false);
    expect(SnapshotSchema.safeParse({ ...snapshot, players: [{ ...player, draftCharge: 1.5 }] }).success).toBe(false);
    expect(SnapshotSchema.safeParse({ ...snapshot, self: { ...snapshot.self, consumedGateIds: ['gate-15'] } }).success).toBe(false);
  });

  it('닉네임은 NFC와 grapheme 수를 사용한다', () => {
    expect(CreateRoomRequestSchema.parse({ nickname: '\u1100\u1161\u1102\u1161', vehicleId: 'car' }).nickname).toBe('가나');
    expect(CreateRoomRequestSchema.safeParse({ nickname: '👩‍👩‍👧‍👦꿈', vehicleId: 'horse' }).success).toBe(true);
    for (const nickname of ['가', '이름\n줄', '이름\u2028줄', '가'.repeat(13)]) {
      expect(CreateRoomRequestSchema.safeParse({ nickname, vehicleId: 'car' }).success).toBe(false);
    }
  });
});

describe('설정 단일 원본과 불변식', () => {
  it('원본 설정을 읽고 150초 기본 코스를 유지한다', () => {
    expect(BALANCE.configVersion).toBe('balance-2.0.0');
    expect(COURSE.courseVersion).toBe('course-2.0.0');
    expect(COURSE.lengthM / BALANCE.movement.baseSpeedMps).toBe(150);
    expect(() => validateGameConfig(BALANCE, COURSE)).not.toThrow();
  });

  it.each(COURSE_IDS)('%s 코스는 ID가 일치하고 제한 시간 안에 완주할 수 있다', (id) => {
    expect(COURSES[id].courseId).toBe(id);
    expect(() => validateGameConfig(BALANCE, COURSES[id])).not.toThrow();
    const tooLong = structuredClone(COURSES[id]);
    tooLong.lengthM = BALANCE.race.hardLimitTicks / BALANCE.network.simulationHz * BALANCE.movement.baseSpeedMps;
    expect(() => validateGameConfig(BALANCE, tooLong)).toThrow();
  });

  it('음수 물리값·가중치 합계·업데이트 주기를 검증한다', () => {
    const negative = structuredClone(BALANCE);
    negative.movement.lateralAccelerationMps2 = -1;
    expect(BalanceConfigSchema.safeParse(negative).success).toBe(false);
    const probabilities = structuredClone(BALANCE);
    probabilities.items.weightsPercent.front.wind++;
    expect(BalanceConfigSchema.safeParse(probabilities).success).toBe(false);
    const schedule = structuredClone(BALANCE);
    schedule.network.snapshotHz = 13;
    expect(BalanceConfigSchema.safeParse(schedule).success).toBe(false);
  });

  it('코스 키 역전·구간 누락·끝 장애물을 거부한다', () => {
    const reversed = structuredClone(COURSE);
    reversed.widthKeysM[1]!.s = 0;
    expect(CourseConfigSchema.safeParse(reversed).success).toBe(false);
    const gap = structuredClone(COURSE);
    gap.sections[1]!.startS++;
    expect(CourseConfigSchema.safeParse(gap).success).toBe(false);
    const finishObstacle = structuredClone(COURSE);
    finishObstacle.obstacles[0]!.s = COURSE.lengthM - 1;
    expect(CourseConfigSchema.safeParse(finishObstacle).success).toBe(false);
  });

  it('서로 독립적인 데이터 간 도로 폭·단독 공격 확률도 검사한다', () => {
    const narrow = structuredClone(COURSE);
    narrow.widthKeysM[0]!.width = 1;
    expect(() => validateGameConfig(BALANCE, narrow)).toThrow();
    const attack = structuredClone(BALANCE);
    attack.items.weightsPercent.solo.wisp = 1;
    expect(() => validateGameConfig(attack, COURSE)).toThrow();
  });
});
