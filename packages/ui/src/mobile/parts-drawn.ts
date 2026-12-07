export interface Drawing {
  parts: number;
  every: number;
  from: number;
}

export function partsDrawnAt({ parts, every, from }: Drawing, now: number) {
  return Math.min(parts, 1 + Math.max(0, Math.floor((now - from) / every)));
}
