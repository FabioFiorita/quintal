import { connectSite } from "@quintal/landing/web";
import { connectMacReleases } from "@quintal/landing/web/mac-releases";
import { siteEvents } from "./analytics/events.ts";

const postHogKey = import.meta.env.PUBLIC_POSTHOG_KEY?.trim() ?? "";
const local =
  import.meta.env.PUBLIC_PORCELAIN_INTEGRATIONS === "local" ||
  (import.meta.env.DEV && postHogKey === "");

export const { analytics, watchPage } = connectSite({
  events: siteEvents,
  postHogKey,
  local: local ? () => import("@quintal/landing/web/local") : undefined,
  onLocalStart: (read) => {
    window.__porcelain = read;
  },
});

export const macReleases = connectMacReleases(
  "porcelain",
  local ? () => import("@quintal/landing/web/sample-releases") : undefined,
);
