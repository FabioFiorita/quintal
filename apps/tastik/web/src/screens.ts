export const screens = ["sign_in", "lists", "list", "not_found"] as const;
export type Screen = (typeof screens)[number];
