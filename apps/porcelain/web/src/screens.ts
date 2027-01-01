import { webScreens } from "@quintal/web/screens";

export const screens = webScreens(["reviews", "review", "samples", "link"]);
export type Screen = (typeof screens)[number];
