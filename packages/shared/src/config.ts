import { z } from 'zod';
import assetVersion from './asset-version.json' with { type: 'json' };
import balanceData from '../../../docs/config/balance.v1.json' with { type: 'json' };
import cloudRoad from '../../../docs/config/courses/cloud-road.v1.json' with { type: 'json' };
import bambooPass from '../../../docs/config/courses/bamboo-pass.v1.json' with { type: 'json' };
import moonLake from '../../../docs/config/courses/moon-lake.v1.json' with { type: 'json' };
import { CourseIdSchema, ItemIdSchema, VehicleIdSchema, type CourseId } from './primitives';

const positive = z.number().finite().positive();
const ticks = z.number().int().positive();
const multiplier = z.number().positive().max(1);
const weights = z.strictObject({ wind: z.number().int().nonnegative(), ink: z.number().int().nonnegative(),
  talisman: z.number().int().nonnegative(), wisp: z.number().int().nonnegative(), cloud: z.number().int().nonnegative() })
  .refine((row) => Object.values(row).reduce((sum, value) => sum + value, 0) === 100, '아이템 가중치 합계는 100이어야 합니다.');

export const BalanceConfigSchema = z.strictObject({
  schemaVersion: z.literal(1), configVersion: z.string().min(1), status: z.literal('playtest-initial-values'),
  network: z.strictObject({ simulationHz: ticks, snapshotHz: ticks, inputHz: ticks, inputStaleMs: positive,
    interpolationMs: positive, extrapolationLimitMs: positive, pingIntervalMs: positive,
    heartbeatTimeoutMs: positive, reconnectGraceMs: positive }),
  room: z.strictObject({ maxMembers: z.literal(8), minRaceMembers: z.literal(2), practiceMembers: z.literal(1),
    loadingTimeoutMs: positive, countdownMs: positive, resultsTimeoutMs: positive, emptyRoomTtlMs: positive, lobbyIdleTtlMs: positive }),
  race: z.strictObject({ hardLimitTicks: ticks, finishWindowTicks: ticks, finishTieToleranceMs: positive,
    spawnContactGraceTicks: ticks, spawnSpacingM: positive }),
  movement: z.strictObject({ baseSpeedMps: positive, lateralMaxSpeedMps: positive, lateralAccelerationMps2: positive,
    collisionRadiusM: positive, contactPasses: ticks, contactMaxCorrectionPerPlayerPerTickM: positive,
    topSpeedRatio: z.number().min(1), brakeSpeedRatio: multiplier, accelMps2: positive, brakeMps2: positive, coastMps2: positive,
    driftScale: z.number().finite().nonnegative(), edgeZoneM: positive, edgeSpeedRatio: multiplier, edgeDecelMps2: positive }),
  jump: z.strictObject({ airTicks: ticks, cooldownTicks: ticks }),
  slipstream: z.strictObject({ rangeM: positive, lateralM: positive, chargeTicks: ticks, bonusRatio: positive }),
  pickup: z.strictObject({ radiusM: positive, lateralFractionOfAllowedHalfWidth: z.number().positive().max(1) }),
  damage: z.strictObject({ postHitProtectionTicks: ticks, postBlockProtectionTicks: ticks,
    obstacleSlowMultiplier: multiplier, obstacleSlowTicks: ticks, obstacleSpeedCut: multiplier }),
  items: z.strictObject({
    useCooldownTicks: ticks, maxRoomInk: ticks, maxRoomWisps: ticks,
    wind: z.strictObject({ durationTicks: ticks, speedMultiplier: z.number().min(1) }),
    ink: z.strictObject({ lifetimeTicks: ticks, spawnBehindM: positive, radiusM: positive, slowMultiplier: multiplier, slowTicks: ticks }),
    talisman: z.strictObject({ durationTicks: ticks, charges: z.literal(1) }),
    wisp: z.strictObject({ rangeM: positive, travelSpeedMps: positive, minTravelTicks: ticks,
      maxTravelTicks: ticks, slowMultiplier: multiplier, slowTicks: ticks }),
    cloud: z.strictObject({ durationTicks: ticks }),
    weightsPercent: z.strictObject({ front: weights, middle: weights, back: weights, solo: weights }),
  }),
  vehicles: z.array(VehicleIdSchema).length(VehicleIdSchema.options.length),
}).superRefine((value, ctx) => {
  if (value.network.simulationHz % value.network.snapshotHz !== 0) {
    ctx.addIssue({ code: 'custom', path: ['network', 'snapshotHz'], message: 'snapshotHz는 simulationHz의 약수여야 합니다.' });
  }
  if (new Set(value.vehicles).size !== value.vehicles.length) {
    ctx.addIssue({ code: 'custom', path: ['vehicles'], message: '탈것 ID는 중복될 수 없습니다.' });
  }
  if (value.items.wisp.minTravelTicks > value.items.wisp.maxTravelTicks) {
    ctx.addIssue({ code: 'custom', path: ['items', 'wisp'], message: '최소 이동 tick이 최대값보다 큽니다.' });
  }
});

const distance = z.number().finite().nonnegative();
export const CourseConfigSchema = z.strictObject({
  schemaVersion: z.literal(1), courseId: CourseIdSchema, courseVersion: z.string().min(1),
  displayName: z.string().min(1), lengthM: positive,
  centerline: z.strictObject({ method: z.literal('integrate-unit-heading-midpoint'), sampleStepM: positive,
    headingKeysDegrees: z.array(z.strictObject({ s: distance, heading: z.number().finite() })).min(2) }),
  widthKeysM: z.array(z.strictObject({ s: distance, width: positive })).min(2),
  sections: z.array(z.strictObject({ id: z.string().min(1), startS: distance, endS: positive })).min(1),
  pickupGateDistancesM: z.array(positive).length(14),
  obstacles: z.array(z.strictObject({ id: z.string().min(1), s: distance, d: z.number().finite(), radiusM: positive, visual: z.string().min(1) })),
}).superRefine((value, ctx) => {
  const fail = (path: string[], message: string) => ctx.addIssue({ code: 'custom', path, message });
  for (const [name, keys] of [
    ['headingKeysDegrees', value.centerline.headingKeysDegrees], ['widthKeysM', value.widthKeysM],
  ] as const) {
    if (keys[0]?.s !== 0 || keys.at(-1)?.s !== value.lengthM || keys.some((key, index) => index > 0 && key.s <= keys[index - 1]!.s)) {
      fail([name], '키는 0부터 코스 끝까지 엄격한 오름차순이어야 합니다.');
    }
  }
  if (value.sections[0]?.startS !== 0 || value.sections.at(-1)?.endS !== value.lengthM ||
      value.sections.some((section, index) => section.startS >= section.endS || (index > 0 && section.startS !== value.sections[index - 1]!.endS))) {
    fail(['sections'], '구간은 코스 전체를 빈틈없이 덮어야 합니다.');
  }
  if (new Set(value.sections.map((section) => section.id)).size !== value.sections.length) fail(['sections'], '구간 ID 중복');
  if (new Set(value.obstacles.map((obstacle) => obstacle.id)).size !== value.obstacles.length) fail(['obstacles'], '장애물 ID 중복');
  if (value.pickupGateDistancesM.some((s, index, all) => s >= value.lengthM || (index > 0 && s <= all[index - 1]!))) fail(['pickupGateDistancesM'], '게이트는 코스 안에서 오름차순이어야 합니다.');
  if (value.obstacles.some((obstacle) => obstacle.s > value.lengthM - 80)) fail(['obstacles'], '결승 전 80m에는 장애물을 배치하지 않습니다.');
});

export type BalanceConfig = z.infer<typeof BalanceConfigSchema>;
export type CourseConfig = z.infer<typeof CourseConfigSchema>;
export const loadBalanceConfig = (value: unknown): BalanceConfig => BalanceConfigSchema.parse(value);
export const loadCourseConfig = (value: unknown): CourseConfig => CourseConfigSchema.parse(value);
export const BALANCE = loadBalanceConfig(balanceData);
export const COURSES: Readonly<Record<CourseId, CourseConfig>> = {
  'cloud-road': loadCourseConfig(cloudRoad), 'bamboo-pass': loadCourseConfig(bambooPass), 'moon-lake': loadCourseConfig(moonLake),
};
export const COURSE_IDS = CourseIdSchema.options;
export const CONFIG_VERSION = BALANCE.configVersion;
export const CLIENT_BUILD = assetVersion.version;
export const ASSET_MANIFEST_HASH = assetVersion.hash;

export function validateGameConfig(balance: BalanceConfig, course: CourseConfig): void {
  if (course.widthKeysM.some((key) => key.width <= balance.movement.collisionRadiusM * 2)) throw new Error('도로 폭이 주행자보다 좁습니다.');
  if (course.lengthM / balance.movement.baseSpeedMps * balance.network.simulationHz >= balance.race.hardLimitTicks) throw new Error('기본 속도로 제한 시간 안에 완주할 수 없습니다.');
  if (balance.items.weightsPercent.solo[ItemIdSchema.enum.wisp] !== 0) throw new Error('1인 연습에서 상대 공격을 추첨할 수 없습니다.');
}
for (const [id, course] of Object.entries(COURSES)) {
  if (course.courseId !== id) throw new Error(`코스 ID 불일치: ${id}`);
  validateGameConfig(BALANCE, course);
}
