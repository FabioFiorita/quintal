import { accountAiChoice } from "./integrations/startup.ts";
import { memoryStorage, onboardingOnDevice } from "@quintal/onboarding/client";
import { createTastikQueryClient, starterListOnDevice, tastikOnboarding } from "@tastik/client";
import { createLocalTastikClient } from "@tastik/client/local";
import type { Locale } from "@tastik/i18n";
import { createMemoryHistory } from "@tanstack/react-router";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { createTastikRouter, TastikWeb } from "./app.tsx";
import { createLocalAnalytics } from "./integrations/analytics/local.ts";
import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { createLocalSpeech } from "@quintal/integrations/speech/local";
import { errorContextSchema } from "./integrations/error-reporting/reports.ts";
import { createLocalPurchases } from "./integrations/purchases/local.ts";

describe.each([1280, 320])("the app shell at %i pixels", (width) => {
  let analytics: ReturnType<typeof createLocalAnalytics>;
  let errors: ReturnType<typeof createLocalErrorReporting<typeof errorContextSchema>>;
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(async () => {
    await page.viewport(width, 760);
    analytics = createLocalAnalytics();
    errors = createLocalErrorReporting(errorContextSchema);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    root.unmount();
    container.remove();
  });

  function open(path: string, locale: Locale = "en") {
    const integrations = {
      analytics: analytics.analytics,
      reporting: errors.reporting,
      purchases: createLocalPurchases({ locale }).purchases,
      speech: createLocalSpeech().speech,
      aiChoice: (accountId: string) => accountAiChoice(memoryStorage(), accountId),
    };
    const client = createLocalTastikClient();
    const queryClient = createTastikQueryClient(client);
    const router = createTastikRouter(
      integrations,
      locale,
      {
        client,
        queryClient,
        onboarding: onboardingOnDevice(memoryStorage(), tastikOnboarding),
        starterList: starterListOnDevice(memoryStorage()),
        leave: () => undefined,
        signInProviders: [],
      },
      createMemoryHistory({ initialEntries: [path] }),
    );
    root.render(
      <TastikWeb
        client={client}
        integrations={integrations}
        locale={locale}
        queryClient={queryClient}
        router={router}
      />,
    );
  }

  test("opens on the lists screen and records the view", async () => {
    open("/");
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Your lists");
    await expect
      .element(
        width >= 768
          ? page.getByRole("link", { name: "Tastik, your lists" })
          : page.getByRole("button", { name: "Show or hide your lists" }),
      )
      .toBeVisible();
    await expect.element(page.getByText("No lists yet. Make your first one.")).toBeVisible();
    expect(analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "lists", locale: "en" } },
    ]);
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("speaks Brazilian Portuguese", async () => {
    open("/", "pt-BR");
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Suas listas");
    expect(analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "lists", locale: "pt-BR" } },
    ]);
  });

  test("explains an unknown address and leads back to the lists", async () => {
    open("/nowhere");
    await expect
      .element(page.getByRole("heading", { level: 1 }))
      .toHaveTextContent("There's nothing here.");
    await page.getByRole("link", { name: "Back to your lists" }).click();
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Your lists");
    expect(analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "not_found", locale: "en" } },
      { event: "screen_viewed", properties: { screen: "lists", locale: "en" } },
    ]);
    expect(errors.read()).toEqual([]);
  });
});
