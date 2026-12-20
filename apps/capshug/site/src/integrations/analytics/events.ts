import { defineSiteEvents } from "@quintal/landing/contracts";
import { sitePages } from "@capshug/i18n/site";
import { scheduleChoices } from "../../features/try-a-schedule/schedule.ts";

export const siteEvents = defineSiteEvents({
  pages: sitePages,
  actions: ["app_store"],
  choices: scheduleChoices,
});

export type CallToAction = (typeof siteEvents.actions)[number];
