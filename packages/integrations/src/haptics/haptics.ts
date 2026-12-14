export const hapticEvents = ["tick", "step", "select", "success"] as const;
export type HapticEvent = (typeof hapticEvents)[number];

export interface Haptics {
  tap(event: HapticEvent): void;
}
