import { defineSiteEvents } from "@quintal/landing/contracts";
import { sitePages } from "@porcelain/i18n/site";
import { agents } from "../../features/try-a-review/agents.ts";

export const siteEvents = defineSiteEvents({
  pages: sitePages,
  actions: ["download", "app_store", "google_play", "sign_in"],
  choices: agents,
});

export type CallToAction = (typeof siteEvents.actions)[number];
