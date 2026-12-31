import { webScreens } from "@quintal/web/screens";

export const screens = webScreens(["paywall", "lists", "list", "connect"]);
export type Screen = (typeof screens)[number];
