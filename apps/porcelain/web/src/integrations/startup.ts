import appVersion from "@porcelain/contracts/app-version.json";
import type { ReadInPage } from "@quintal/integrations/web/kept-in-page";
import { reportWhile } from "@quintal/integrations/analytics/usage-switch";
import { startPageReporting, type PageReporting } from "@quintal/integrations/web/start-reporting";
import { screens, type Screen } from "../screens.ts";
import { sharesUsage } from "../usage.ts";
import { eventSchemas } from "./events.ts";

export type Integrations = PageReporting<typeof eventSchemas, Screen>;

declare global {
  interface Window {
    __porcelain?: ReadInPage;
  }
}

const reported = { eventSchemas, screens };

export async function startIntegrations(): Promise<Integrations> {
  if (import.meta.env.DEV || import.meta.env.VITE_PORCELAIN_INTEGRATIONS) {
    const { keepReportingInPage } = await import("@quintal/integrations/web/kept-in-page");
    const { read, ...inThePage } = keepReportingInPage(reported);
    window.__porcelain = read;
    return reportWhile(sharesUsage, inThePage);
  }
  return reportWhile(
    sharesUsage,
    startPageReporting({
      ...reported,
      key: import.meta.env.VITE_POSTHOG_KEY,
      app: {
        name: window.desktopApp ? "desktop" : "web",
        version: window.desktopApp?.updates.running || appVersion.version,
      },
    }),
  );
}
