import type { Page, Route } from "playwright";
import type { BrowserCommandContext } from "vitest/node";

interface Capture {
  event: string;
  properties: Record<string, unknown>;
}

const endpoint = "**/__hello_analytics_contract/**";
const requests = new WeakMap<Page, Capture[]>();
const sdkProperties = new Set(["distinct_id", "token", "$process_person_profile"]);

declare module "vitest/browser" {
  interface BrowserCommands {
    recordAnalyticsTransport: () => Promise<void>;
    readAnalyticsTransport: () => Promise<Capture[]>;
  }
}

export const analyticsTransport = {
  async recordAnalyticsTransport({ page }: BrowserCommandContext) {
    const received: Capture[] = [];
    requests.set(page, received);
    await page.route(endpoint, async (route: Route) => {
      const request = route.request();
      if (request.method() === "POST") {
        const payload = request.postDataJSON() as Capture | { batch: Capture[] };
        const events = "batch" in payload ? payload.batch : [payload];
        for (const { event, properties } of events) {
          received.push({
            event,
            properties: Object.fromEntries(
              Object.entries(properties).filter(([key]) => !sdkProperties.has(key)),
            ),
          });
        }
      }
      await route.fulfill({ json: { status: 1 } });
    });
  },

  readAnalyticsTransport({ page }: BrowserCommandContext) {
    return requests.get(page) ?? [];
  },
};
