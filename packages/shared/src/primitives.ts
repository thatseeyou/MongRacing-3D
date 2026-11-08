import { z } from 'zod';

export const IdSchema = z.string().min(1).max(256);
export const NonnegativeSchema = z.number().finite().nonnegative();
export const TickSchema = z.number().int().nonnegative();
export const SequenceSchema = z.number().int().nonnegative();
export const CharacterIdSchema = z.enum(['seonbi', 'mugwan', 'hwarang', 'shusheng', 'wuxia', 'agassi', 'gungnyeo', 'yeonhwa', 'guifei', 'xiake']);
export type CharacterId = z.infer<typeof CharacterIdSchema>;
export const DEFAULT_CHARACTER: CharacterId = 'seonbi';

export const VehicleIdSchema = z.enum(['car', 'carriage', 'bicycle', 'motorcycle', 'horse', 'scooter', 'tuktuk', 'palanquin', 'segway', 'wheelchair']);
export const ItemIdSchema = z.enum(['wind', 'ink', 'talisman', 'wisp', 'cloud']);
export const PhaseSchema = z.enum(['LOBBY', 'LOADING', 'COUNTDOWN', 'RACING', 'RESULTS', 'CLOSED']);
export const CourseIdSchema = z.enum(['cloud-road', 'bamboo-pass', 'moon-lake']);
export const ModeSchema = z.enum(['race', 'practice']);
export const RacerStatusSchema = z.enum(['ACTIVE', 'FINISHED', 'DNF']);
export const DnfReasonSchema = z.enum(['TIME_LIMIT', 'FINISH_WINDOW', 'DISCONNECTED', 'LEFT']);
export const AxisSchema = z.union([z.literal(-1), z.literal(0), z.literal(1)]);

const graphemes = new Intl.Segmenter('ko', { granularity: 'grapheme' });
export const NicknameSchema = z.string().max(120).transform((value) => value.normalize('NFC'))
  .refine((value) => !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value), '제어문자와 줄바꿈은 사용할 수 없습니다.')
  .refine((value) => {
    const count = [...graphemes.segment(value)].length;
    return count >= 2 && count <= 12;
  }, '닉네임은 2~12글자여야 합니다.');

export type VehicleId = z.infer<typeof VehicleIdSchema>;
export type ItemId = z.infer<typeof ItemIdSchema>;
export type Phase = z.infer<typeof PhaseSchema>;
export type CourseId = z.infer<typeof CourseIdSchema>;
export type Mode = z.infer<typeof ModeSchema>;
export type RacerStatus = z.infer<typeof RacerStatusSchema>;
export type DnfReason = z.infer<typeof DnfReasonSchema>;
export type Axis = z.infer<typeof AxisSchema>;
