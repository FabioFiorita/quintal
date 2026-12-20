import { connectSite } from "@quintal/landing/web";
import { siteEvents } from "./analytics/events.ts";
import type { MacReleases } from "./releases/releases.ts";

const postHogKey = import.meta.env.PUBLIC_POSTHOG_KEY?.trim() ?? "";
const local =
  import.meta.env.PUBLIC_TASTIK_INTEGRATIONS === "local" ||
  (import.meta.env.DEV && postHogKey === "");

export const { analytics, watchPage } = connectSite({
  events: siteEvents,
  postHogKey,
  local: local ? () => import("@quintal/landing/web/local") : undefined,
  onLocalStart: (read) => {
    window.__tastik = read;
  },
});

let releases: Promise<MacReleases> | undefined;

async function startReleases(): Promise<MacReleases> {
  if (!local) {
    const { createGitHubReleases } = await import("./releases/github.ts");
    return createGitHubReleases();
  }
  const [{ createLocalReleases }, { sampleReleases }] = await Promise.all([
    import("./releases/local.ts"),
    import("../features/mac-download/sample-releases.ts"),
  ]);
  const sample = new URLSearchParams(location.search).get("releases");
  return createLocalReleases(
    sampleReleases[sample === "none" || sample === "draft" ? sample : "published"],
  );
}

export const macReleases: MacReleases = {
  newest: async () => {
    releases ??= startReleases();
    return (await releases).newest();
  },
};
