import { createLocalHelloClient } from "@hello/client/local";
import { createHelloI18n, type HelloI18n } from "@hello/i18n";
import { createMemoryHistory } from "@tanstack/react-router";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createHelloQueryClient, createHelloRouter, HelloWeb } from "../../app.tsx";

import { createLocalAnalytics } from "../../integrations/analytics/local.ts";
import { webPlatform } from "../../integrations/platform/desktop.ts";
import type { Platform } from "../../integrations/platform/index.tsx";
import { createLocalPlatform } from "../../integrations/platform/local.ts";

describe.each([1280, 320])("Greetings at %i pixels", (width) => {
  let analytics: ReturnType<typeof createLocalAnalytics>;
  let client: ReturnType<typeof createLocalHelloClient>;
  let queryClient: ReturnType<typeof createHelloQueryClient>;
  let root: Root;
  let i18n: HelloI18n;
  let container: HTMLDivElement;

  beforeEach(async () => {
    await page.viewport(width, 760);
    analytics = createLocalAnalytics();
    client = createLocalHelloClient();
    i18n = await createHelloI18n(["en"]);
    queryClient = createHelloQueryClient();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    root.unmount();
    queryClient.clear();
    container.remove();
  });

  function openGreetings(platform: Platform = webPlatform) {
    const router = createHelloRouter(
      analytics.analytics,
      createMemoryHistory({ initialEntries: ["/"] }),
    );
    root.render(
      <HelloWeb
        analytics={analytics.analytics}
        client={client}
        i18n={i18n}
        platform={platform}
        queryClient={queryClient}
        router={router}
      />,
    );
  }

  const list = () => page.getByRole("region", { name: "Recent greetings" });
  const name = () => page.getByRole("textbox", { name: "Name" });
  const exportButton = () => page.getByRole("button", { name: "Export", exact: true });
  const add = () => page.getByRole("button", { name: "Add greeting" });

  test("shows loading while the initial list is pending", async () => {
    const release = client.holdNext("listGreetings");
    openGreetings();
    try {
      await expect.element(list().getByRole("status")).toHaveTextContent("Loading greetings…");
    } finally {
      release();
    }
    await expect.element(list().getByRole("status")).toHaveTextContent("No greetings yet.");
  });

  test("shows the empty list and hides desktop export on the web", async () => {
    openGreetings();
    await expect.element(list().getByRole("status")).toHaveTextContent("No greetings yet.");
    await expect.element(exportButton()).not.toBeInTheDocument();
    expect(analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "greetings" } },
    ]);
  });

  test("shows the latest greeting first when the list loads", async () => {
    await client.createGreeting({ name: "Ada Lovelace" });
    await client.createGreeting({ name: "Grace Hopper" });
    openGreetings();
    const items = list().getByRole("listitem");
    await expect.element(items).toHaveLength(2);
    await expect.element(items.nth(0)).toHaveTextContent("Hello, Grace Hopper!");
    await expect.element(items.nth(1)).toHaveTextContent("Hello, Ada Lovelace!");
  });

  test("shows a load failure and recovers when retried", async () => {
    client.failNext("listGreetings", new Error("Unavailable"));
    openGreetings();
    await expect
      .element(list().getByRole("alert").getByText("Could not load greetings.", { exact: true }))
      .toBeVisible();
    await list().getByRole("button", { name: "Retry" }).click();
    await expect.element(list().getByRole("status")).toHaveTextContent("No greetings yet.");
  });

  test("describes an invalid name beside its field", async () => {
    openGreetings();
    await name().fill("   ");
    await add().click();
    await expect
      .element(name())
      .toHaveAccessibleDescription("Enter a name between 1 and 80 characters.");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Enter a name between 1 and 80 characters.");
  });

  test("keeps the submit button the same size and prevents a second submission", async () => {
    const release = client.holdNext("createGreeting");
    openGreetings();
    try {
      await name().fill("Ada Lovelace");
      const before = add().element().getBoundingClientRect();
      await add().click();
      const submitting = page.getByRole("button", { name: "Adding…" });
      await expect.element(submitting).toBeDisabled();
      const during = submitting.element().getBoundingClientRect();
      expect([during.width, during.height]).toEqual([before.width, before.height]);
      await name().click();
      await userEvent.keyboard("{Enter}");
      await expect.element(list().getByRole("status")).toHaveTextContent("No greetings yet.");
    } finally {
      release();
    }
    await expect.element(list().getByRole("listitem")).toHaveTextContent("Hello, Ada Lovelace!");
    await expect.element(add()).toBeEnabled();
    await expect.element(list().getByRole("listitem")).toHaveLength(1);
    expect(analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "greetings" } },
      { event: "greeting_created", properties: { screen: "greetings" } },
    ]);
  });

  test("wraps an 80-character name without horizontal overflow", async () => {
    const longName = "W".repeat(80);
    await client.createGreeting({ name: longName });
    openGreetings();
    const item = list().getByRole("listitem");
    await expect.element(item).toHaveTextContent(`Hello, ${longName}!`);
    const range = document.createRange();
    range.selectNodeContents(item.element());
    expect(range.getClientRects().length).toBeGreaterThan(1);
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("exports the loaded greetings and shows the chosen location", async () => {
    const choice = Promise.withResolvers<string>();
    await client.createGreeting({ name: "Ada Lovelace" });
    openGreetings(createLocalPlatform(() => choice.promise));

    await expect.element(exportButton()).toBeEnabled();
    try {
      await exportButton().click();
      await expect.element(page.getByRole("button", { name: "Exporting…" })).toBeDisabled();
    } finally {
      choice.resolve("/Downloads/hello.json");
    }
    await expect
      .element(list().getByRole("status"))
      .toHaveTextContent("Saved to /Downloads/hello.json.");
    await expect.element(exportButton()).toBeEnabled();
    expect(analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "greetings" } },
      { event: "greetings_exported", properties: { screen: "greetings", count: 1 } },
    ]);
  });

  test("returns to idle without a message when export is cancelled", async () => {
    const choice = Promise.withResolvers<undefined>();
    await client.createGreeting({ name: "Ada Lovelace" });
    openGreetings(createLocalPlatform(() => choice.promise));

    try {
      await exportButton().click();
      await expect.element(page.getByRole("button", { name: "Exporting…" })).toBeDisabled();
    } finally {
      choice.resolve(undefined);
    }
    await expect.element(exportButton()).toBeEnabled();
    await expect.element(list().getByRole("status")).not.toBeInTheDocument();
    await expect.element(list().getByRole("alert")).not.toBeInTheDocument();
    expect(analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "greetings" } },
    ]);
  });

  test("shows an export failure and leaves the action available", async () => {
    await client.createGreeting({ name: "Ada Lovelace" });
    openGreetings(
      createLocalPlatform(async () => {
        throw new Error("Disk full");
      }),
    );

    await exportButton().click();
    await expect
      .element(list().getByRole("alert"))
      .toHaveTextContent("Could not export greetings. Try again.");
    await expect.element(exportButton()).toBeEnabled();
  });

  test("reports an app render error and recovers on retry", async () => {
    let shouldThrow = true;
    const platform: Platform = {
      get exportGreetings() {
        if (shouldThrow) throw new Error("Private error text");
        return undefined;
      },
    };

    openGreetings(platform);
    await expect
      .element(page.getByRole("alert").getByText("Something went wrong.", { exact: true }))
      .toBeVisible();
    expect(analytics.read().filter(({ event }) => event === "error_caught")).toEqual([
      { event: "error_caught", properties: { boundary: "app_root" } },
    ]);

    shouldThrow = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(list().getByRole("status")).toHaveTextContent("No greetings yet.");
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  });

  test("renders a greeting and its validation message in pt-BR", async () => {
    i18n = await createHelloI18n(["pt-BR"]);
    await client.createGreeting({ name: "Ada Lovelace" });
    openGreetings();

    const region = page.getByRole("region", { name: "Saudações recentes" });
    await expect
      .element(page.getByRole("heading", { name: "Saudações", exact: true }))
      .toBeVisible();
    await expect.element(region.getByRole("listitem")).toHaveTextContent("Olá, Ada Lovelace!");

    await page.getByRole("button", { name: "Adicionar saudação" }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Nome" }))
      .toHaveAccessibleDescription("Digite um nome entre 1 e 80 caracteres.");
  });
});
