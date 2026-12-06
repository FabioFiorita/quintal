import type { Page, Route } from "playwright";
import type { BrowserCommandContext } from "vitest/node";

export interface Capture {
  event: string;
  properties: Record<string, unknown>;
}

const endpoint = "**/__capshug_posthog/**";
const requests = new WeakMap<Page, Capture[]>();

declare module "vitest/browser" {
  interface BrowserCommands {
    recordPostHog: () => Promise<void>;
    readPostHog: () => Promise<Capture[]>;
  }
}

export const posthogTransport = {
  async recordPostHog({ page }: BrowserCommandContext) {
    const received: Capture[] = [];
    requests.set(page, received);
    await page.route(endpoint, async (route: Route) => {
      const request = route.request();
      if (request.method() === "POST") {
        const payload = request.postDataJSON() as Capture | { batch: Capture[] };
        received.push(...("batch" in payload ? payload.batch : [payload]));
      }
      await route.fulfill({ json: { status: 1 } });
    });
  },

  readPostHog({ page }: BrowserCommandContext) {
    return requests.get(page) ?? [];
  },
};
