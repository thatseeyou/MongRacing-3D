import { z } from 'zod';
import { AxisSchema, CharacterIdSchema, CourseIdSchema, DnfReasonSchema, IdSchema, ItemIdSchema, ModeSchema, NicknameSchema,
  NonnegativeSchema, PhaseSchema, SequenceSchema, TickSchema, VehicleIdSchema } from './primitives';
import { HeldItemSchema, RaceContextSchema, RaceResultSchema, RoomStateSchema, SnapshotSchema } from './models';

const envelope = { v: z.literal(1) };
const commandBase = {
  ...envelope, type: z.literal('command'), connectionId: IdSchema, requestId: IdSchema,
  expectedRoomRevision: SequenceSchema.optional(),
};
const roomCommand = { ...commandBase, raceId: z.null() };
const raceCommand = { ...commandBase, raceId: IdSchema };
const empty = z.strictObject({});
export const MemberProfileSchema = z.strictObject({ nickname: NicknameSchema, vehicleId: VehicleIdSchema, characterId: CharacterIdSchema.optional() });
export const HelloMessageSchema = z.strictObject({
  ...envelope, type: z.literal('hello'), roomId: IdSchema, memberId: IdSchema,
  resumeToken: z.string().min(1).max(256), clientBuild: IdSchema,
});
export const InputMessageSchema = z.strictObject({
  ...envelope, type: z.literal('input'), connectionId: IdSchema, raceId: IdSchema,
  inputSeq: z.number().int().positive(), axis: AxisSchema, throttle: AxisSchema, jump: z.boolean(),
});
export const CommandMessageSchema = z.discriminatedUnion('name', [
  z.strictObject({ ...roomCommand, name: z.literal('member.update'), payload: MemberProfileSchema }),
  z.strictObject({ ...roomCommand, name: z.literal('member.ready'), payload: z.strictObject({ ready: z.boolean() }) }),
  z.strictObject({ ...roomCommand, name: z.literal('room.course'), payload: z.strictObject({ courseId: CourseIdSchema }) }),
  z.strictObject({ ...roomCommand, expectedRoomRevision: SequenceSchema, name: z.literal('room.start'), payload: z.strictObject({ mode: ModeSchema }) }),
  z.strictObject({ ...raceCommand, name: z.literal('member.loaded'), payload: z.strictObject({ configVersion: IdSchema, courseVersion: IdSchema, assetManifestHash: IdSchema }) }),
  z.strictObject({ ...raceCommand, name: z.literal('member.loadFailed'), payload: z.strictObject({ reason: z.enum(['ASSET_FETCH', 'ASSET_DECODE', 'VERSION_MISMATCH']) }) }),
  z.strictObject({ ...raceCommand, name: z.literal('room.cancelStart'), payload: empty }),
  z.strictObject({ ...raceCommand, name: z.literal('item.use'), payload: z.strictObject({ itemInstanceId: IdSchema }) }),
  z.strictObject({ ...raceCommand, name: z.literal('practice.stop'), payload: empty }),
  z.strictObject({ ...roomCommand, expectedRoomRevision: SequenceSchema, name: z.literal('room.returnLobby'), payload: empty }),
  z.strictObject({ ...roomCommand, expectedRoomRevision: SequenceSchema, name: z.literal('member.kick'), payload: z.strictObject({ targetMemberId: IdSchema }) }),
  z.strictObject({ ...roomCommand, name: z.literal('member.leave'), payload: empty }),
]);
export const ClientMessageSchema = z.union([
  HelloMessageSchema, InputMessageSchema, CommandMessageSchema,
  z.strictObject({ ...envelope, type: z.literal('ping'), connectionId: IdSchema, pingSeq: SequenceSchema, clientTimeMs: NonnegativeSchema }),
  z.strictObject({ ...envelope, type: z.literal('resync'), connectionId: IdSchema }),
]);

const cause = z.enum(['wisp', 'ink', 'obstacle']);
export const RaceEventSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('ITEM_GRANTED'), memberId: IdSchema, heldItem: HeldItemSchema, gateId: z.string().regex(/^gate-(0[1-9]|1[0-4])$/) }),
  z.strictObject({ kind: z.literal('ITEM_USED'), memberId: IdSchema, itemId: ItemIdSchema, entityId: IdSchema.nullable(), targetId: IdSchema.nullable() }),
  z.strictObject({ kind: z.literal('HIT'), targetId: IdSchema, sourceId: IdSchema.nullable(), cause, slowUntilTick: TickSchema, protectedUntilTick: TickSchema }),
  z.strictObject({ kind: z.literal('BLOCKED'), targetId: IdSchema, cause, protectedUntilTick: TickSchema }),
  z.strictObject({ kind: z.literal('FINISHED'), memberId: IdSchema, finishTimeMs: NonnegativeSchema }),
  z.strictObject({ kind: z.literal('DNF'), memberId: IdSchema, reason: DnfReasonSchema }),
]);
const serverBase = { ...envelope, serverTimeMs: NonnegativeSchema };
export const ServerMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...serverBase, type: z.literal('welcome'), connectionId: IdSchema, memberId: IdSchema,
    roomState: RoomStateSchema, snapshot: SnapshotSchema.nullable(), result: RaceResultSchema.nullable() }),
  z.strictObject({ ...serverBase, type: z.literal('room.state'), roomState: RoomStateSchema }),
  z.strictObject({ ...serverBase, type: z.literal('race.prepare'), context: RaceContextSchema }),
  z.strictObject({ ...serverBase, type: z.literal('race.start'), raceId: IdSchema, startAtMs: NonnegativeSchema, initialSnapshot: SnapshotSchema }),
  z.strictObject({ ...serverBase, type: z.literal('race.snapshot'), snapshot: SnapshotSchema }),
  z.strictObject({ ...serverBase, type: z.literal('race.event'), eventId: SequenceSchema, raceId: IdSchema, tick: TickSchema, event: RaceEventSchema }),
  z.strictObject({ ...serverBase, type: z.literal('race.progress'), raceId: IdSchema, mode: ModeSchema,
    leaderProgress: z.number().min(0).max(1), activeCount: z.number().int().min(0).max(8), finishCount: z.number().int().min(0).max(8), deadlineElapsedMs: NonnegativeSchema }),
  z.strictObject({ ...serverBase, type: z.literal('race.result'), result: RaceResultSchema }),
  z.strictObject({ ...serverBase, type: z.literal('command.result'), requestId: IdSchema, ok: z.boolean(), code: z.string().nullable(), roomRevision: SequenceSchema }),
  z.strictObject({ ...serverBase, type: z.literal('pong'), pingSeq: SequenceSchema, clientTimeMs: NonnegativeSchema }),
  z.strictObject({ ...serverBase, type: z.literal('session.closed'), code: z.enum(['KICKED', 'LEFT', 'SESSION_EXPIRED', 'SESSION_REPLACED', 'ROOM_CLOSED']) }),
  z.strictObject({ ...serverBase, type: z.literal('error'), code: z.string(), message: z.string(), fatal: z.boolean(), retryAfterMs: NonnegativeSchema.optional() }),
]);

export const CreateRoomRequestSchema = MemberProfileSchema;
export const CreateRoomResponseSchema = z.strictObject({
  roomId: IdSchema, inviteCode: IdSchema, invitePath: z.string().min(1), memberId: IdSchema,
  resumeToken: z.string().min(1), roomState: RoomStateSchema,
});
export const JoinRoomResponseSchema = z.strictObject({
  roomId: IdSchema, memberId: IdSchema, resumeToken: z.string().min(1), roomState: RoomStateSchema,
});
export const PublicRoomResponseSchema = z.strictObject({
  roomId: IdSchema, phase: PhaseSchema, memberCount: z.number().int().min(0).max(8),
  maxMembers: z.literal(8), joinable: z.boolean(), mode: ModeSchema.nullable(),
});
export const HttpErrorSchema = z.strictObject({ error: z.strictObject({
  code: z.string(), message: z.string(), retryAfterMs: NonnegativeSchema.optional(),
}) });

export type HelloMessage = z.infer<typeof HelloMessageSchema>;
export type InputMessage = z.infer<typeof InputMessageSchema>;
export type CommandMessage = z.infer<typeof CommandMessageSchema>;
export type ClientMessage = z.infer<typeof ClientMessageSchema>;
export type ServerMessage = z.infer<typeof ServerMessageSchema>;
export type RaceEvent = z.infer<typeof RaceEventSchema>;
export type CreateRoomRequest = z.infer<typeof CreateRoomRequestSchema>;
export type CreateRoomResponse = z.infer<typeof CreateRoomResponseSchema>;
export type JoinRoomResponse = z.infer<typeof JoinRoomResponseSchema>;
export type PublicRoomResponse = z.infer<typeof PublicRoomResponseSchema>;
