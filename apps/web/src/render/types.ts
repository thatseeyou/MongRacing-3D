import type { CharacterId, InkView, RaceEvent, VehicleId, WispView } from '@mong-racing/shared';

export type RacerVisual = {
  id: string; number: number; name: string; vehicle: VehicleId; character: CharacterId;
  s: number; d: number; vD: number; vS: number;
  self: boolean; hidden: boolean;
  wind: boolean; cloud: boolean; shield: boolean; slow: boolean; protect: boolean; targeted: boolean;
  air: number; draft: boolean;
};

export type CameraMode = 'attract' | 'grid' | 'countdown' | 'chase' | 'finish';

export type VisualFrame = {
  mode: CameraMode;
  focusId: string | null;
  racers: RacerVisual[];
  countdown: number;
  tick: number;
  inks: InkView[];
  wisps: WispView[];
  consumedGates: ReadonlySet<string>;
};

export type VisualEvent = RaceEvent;
