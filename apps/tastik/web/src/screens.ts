export const screens = ["lists", "not_found"] as const;
export type Screen = (typeof screens)[number];
