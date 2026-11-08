import { z } from 'zod';
import {
  CharacterIdSchema, CourseIdSchema, DnfReasonSchema, IdSchema, ItemIdSchema, ModeSchema, NonnegativeSchema,
  PhaseSchema, RacerStatusSchema, SequenceSchema, TickSchema, VehicleIdSchema,
} from './primitives';

const displayNumber = z.number().int().min(1).max(8);
const finite = z.number().finite();

export const MemberViewSchema = z.strictObject({
  memberId: IdSchema, displayNumber, nickname: z.string(), vehicleId: VehicleIdSchema, characterId: CharacterIdSchema.optional(),
  ready: z.boolean(), connected: z.boolean(), joinedOrder: SequenceSchema,
  seatState: z.enum(['lobby', 'racer', 'waiting']), reconnectDeadlineMs: NonnegativeSchema.nullable(),
});
export const RaceContextSchema = z.strictObject({
  raceId: IdSchema, mode: ModeSchema, rosterIds: z.array(IdSchema).max(8), loadedIds: z.array(IdSchema).max(8),
  courseId: CourseIdSchema, courseVersion: IdSchema, configVersion: IdSchema,
  assetManifestHash: IdSchema, loadingDeadlineMs: NonnegativeSchema, startAtMs: NonnegativeSchema.nullable(),
});
export const RoomStateSchema = z.strictObject({
  roomId: IdSchema, invitePath: z.string().min(1), revision: SequenceSchema, phase: PhaseSchema,
  hostMemberId: IdSchema.nullable(), courseId: CourseIdSchema, members: z.array(MemberViewSchema).max(8),
  raceContext: RaceContextSchema.nullable(), phaseReason: z.string().nullable(),
});
export const RacerViewSchema = z.strictObject({
  memberId: IdSchema, slot: z.number().int().min(0).max(7), displayNumber,
  nickname: z.string(), vehicleId: VehicleIdSchema, characterId: CharacterIdSchema.optional(), status: RacerStatusSchema,
  connected: z.boolean(), s: NonnegativeSchema, d: finite, vS: NonnegativeSchema, vD: finite,
  liveOrder: displayNumber, finishTimeMs: NonnegativeSchema.nullable(), finishRank: displayNumber.nullable(),
  dnfReason: DnfReasonSchema.nullable(), windUntilTick: TickSchema, cloudUntilTick: TickSchema,
  shieldUntilTick: TickSchema, shieldCharges: z.union([z.literal(0), z.literal(1)]),
  slowUntilTick: TickSchema, slowMultiplier: z.number().positive().max(1), protectedUntilTick: TickSchema,
  airUntilTick: TickSchema, jumpReadyTick: TickSchema, draftCharge: z.number().min(0).max(1),
});
export const InkViewSchema = z.strictObject({
  entityId: IdSchema, ownerId: IdSchema, s: NonnegativeSchema, d: finite,
  radiusM: z.number().positive(), createdTick: TickSchema, expiresTick: TickSchema,
});
export const WispViewSchema = z.strictObject({
  entityId: IdSchema, ownerId: IdSchema, targetId: IdSchema, launchTick: TickSchema,
  impactTick: TickSchema, launchS: NonnegativeSchema, launchD: finite,
});
export const HeldItemSchema = z.strictObject({ itemInstanceId: IdSchema, itemId: ItemIdSchema });
export const SnapshotSchema = z.strictObject({
  raceId: IdSchema, snapshotId: SequenceSchema, tick: TickSchema, serverTimeMs: NonnegativeSchema,
  mode: ModeSchema, startAtMs: NonnegativeSchema, deadlineElapsedMs: NonnegativeSchema,
  players: z.array(RacerViewSchema).max(8), inks: z.array(InkViewSchema).max(32), wisps: z.array(WispViewSchema).max(16),
  self: z.strictObject({
    memberId: IdSchema, heldItem: HeldItemSchema.nullable(), lastProcessedInputSeq: SequenceSchema,
    consumedGateIds: z.array(z.string().regex(/^gate-(0[1-9]|1[0-4])$/)).max(14), nextItemUseTick: TickSchema,
  }).nullable(),
});
export const ResultEntrySchema = z.strictObject({
  memberId: IdSchema, displayNumber, nickname: z.string(), vehicleId: VehicleIdSchema, characterId: CharacterIdSchema.optional(),
  rank: displayNumber.nullable(), finishTimeMs: NonnegativeSchema.nullable(), finalS: NonnegativeSchema,
  status: z.enum(['FINISHED', 'DNF']), dnfReason: DnfReasonSchema.nullable(),
});
export const RaceResultSchema = z.strictObject({
  raceId: IdSchema, mode: ModeSchema, outcome: z.enum(['COMPLETED', 'CANCELLED', 'ABORTED']),
  reason: z.enum(['ALL_DONE', 'TIME_LIMIT', 'FINISH_WINDOW', 'PRACTICE_STOPPED', 'SERVER_OVERLOAD']).nullable(),
  entries: z.array(ResultEntrySchema).max(8),
});

export type MemberView = z.infer<typeof MemberViewSchema>;
export type RaceContext = z.infer<typeof RaceContextSchema>;
export type RoomState = z.infer<typeof RoomStateSchema>;
export type RacerView = z.infer<typeof RacerViewSchema>;
export type InkView = z.infer<typeof InkViewSchema>;
export type WispView = z.infer<typeof WispViewSchema>;
export type HeldItem = z.infer<typeof HeldItemSchema>;
export type Snapshot = z.infer<typeof SnapshotSchema>;
export type ResultEntry = z.infer<typeof ResultEntrySchema>;
export type RaceResult = z.infer<typeof RaceResultSchema>;
