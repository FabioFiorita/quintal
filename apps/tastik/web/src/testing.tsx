import { createLocalTastikClient, type LocalTastikClientOptions } from "@tastik/client/local";
import type { Locale } from "@tastik/i18n";
import { createMemoryHistory } from "@tanstack/react-router";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach } from "vitest";
import { page } from "vitest/browser";
import { createTastikQueryClient, createTastikRouter, TastikWeb } from "./app.tsx";
import { createLocalAnalytics } from "./integrations/analytics/local.ts";
import { createLocalErrorReporting } from "./integrations/error-reporting/local.ts";

export function useTestApp(width: number) {
  const state = {} as {
    root: Root;
    container: HTMLDivElement;
    analytics: ReturnType<typeof createLocalAnalytics>;
    errors: ReturnType<typeof createLocalErrorReporting>;
    client: ReturnType<typeof createLocalTastikClient>;
    router: ReturnType<typeof createTastikRouter>;
  };

  beforeEach(async () => {
    await page.viewport(width, 800);
    state.analytics = createLocalAnalytics();
    state.errors = createLocalErrorReporting();
    state.container = document.createElement("div");
    document.body.append(state.container);
    state.root = createRoot(state.container);
  });

  afterEach(() => {
    state.root.unmount();
    state.container.remove();
  });

  function open(
    path: string,
    {
      locale = "en",
      lists,
      before,
    }: {
      locale?: Locale;
      lists?: LocalTastikClientOptions["lists"];
      before?: (client: ReturnType<typeof createLocalTastikClient>) => void;
    } = {},
  ) {
    state.client = createLocalTastikClient({ lists });
    before?.(state.client);
    const integrations = {
      analytics: state.analytics.analytics,
      reporting: state.errors.reporting,
    };
    state.router = createTastikRouter(
      integrations,
      locale,
      createMemoryHistory({ initialEntries: [path] }),
    );
    state.root.render(
      <TastikWeb
        client={state.client}
        integrations={integrations}
        locale={locale}
        queryClient={createTastikQueryClient()}
        router={state.router}
      />,
    );
    return state.client;
  }

  return { state, open };
}
