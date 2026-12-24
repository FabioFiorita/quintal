import { defineSiteEvents } from "@quintal/landing/contracts";
import { sitePages } from "@tastik/i18n/site";
import { listChoices } from "../../features/try-a-list/examples.ts";

export const siteEvents = defineSiteEvents({
  pages: sitePages,
  actions: ["start", "app_store", "sign_in"],
  choices: listChoices,
});

export type CallToAction = (typeof siteEvents.actions)[number];
