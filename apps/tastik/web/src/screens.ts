export const screens = ["lists", "list", "not_found"] as const;
export type Screen = (typeof screens)[number];
