export const screens = ["sign_in", "paywall", "lists", "list", "not_found"] as const;
export type Screen = (typeof screens)[number];
