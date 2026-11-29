import { createLocalHelloClient } from "@hello/client/local";
import { createHelloI18n, type HelloI18n } from "@hello/i18n";
import { createMemoryHistory } from "@tanstack/react-router";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createHelloQueryClient, createHelloRouter, HelloWeb } from "../../app.tsx";

describe.each([1280, 320])("Greetings at %i pixels", (width) => {
  let client: ReturnType<typeof createLocalHelloClient>;
  let queryClient: ReturnType<typeof createHelloQueryClient>;
  let root: Root;
  let i18n: HelloI18n;
  let container: HTMLDivElement;

  beforeEach(async () => {
    await page.viewport(width, 760);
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

  function openGreetings() {
    const router = createHelloRouter(createMemoryHistory({ initialEntries: ["/"] }));
    root.render(<HelloWeb client={client} i18n={i18n} queryClient={queryClient} router={router} />);
  }

  async function capture(state: string) {
    if (import.meta.env.VITE_HELLO_CAPTURE === "1") {
      await page.screenshot({ path: `.verify/${state}-${width}.png` });
    }
  }

  const list = () => page.getByRole("region", { name: "Recent greetings" });
  const name = () => page.getByRole("textbox", { name: "Name" });
  const add = () => page.getByRole("button", { name: "Add greeting" });

  test("shows loading while the initial list is pending", async () => {
    const release = client.holdNext("listGreetings");
    openGreetings();
    try {
      await expect.element(list().getByRole("status")).toHaveTextContent("Loading greetings…");
      await capture("loading");
    } finally {
      release();
    }
    await expect.element(list().getByRole("status")).toHaveTextContent("No greetings yet.");
  });

  test("shows the empty list", async () => {
    openGreetings();
    await expect.element(list().getByRole("status")).toHaveTextContent("No greetings yet.");
    await capture("empty");
  });

  test("shows the latest greeting first when the list loads", async () => {
    await client.createGreeting({ name: "Ada Lovelace" });
    await client.createGreeting({ name: "Grace Hopper" });
    openGreetings();
    const items = list().getByRole("listitem");
    await expect.element(items).toHaveLength(2);
    await expect.element(items.nth(0)).toHaveTextContent("Hello, Grace Hopper!");
    await expect.element(items.nth(1)).toHaveTextContent("Hello, Ada Lovelace!");
    await capture("loaded");
  });

  test("shows a load failure and recovers when retried", async () => {
    client.failNext("listGreetings", new Error("Unavailable"));
    openGreetings();
    await expect
      .element(list().getByRole("alert").getByText("Could not load greetings.", { exact: true }))
      .toBeVisible();
    await capture("load-error");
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
    await capture("invalid-name");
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
      await capture("submitting");
    } finally {
      release();
    }
    await expect.element(list().getByRole("listitem")).toHaveTextContent("Hello, Ada Lovelace!");
    await expect.element(add()).toBeEnabled();
    await expect.element(list().getByRole("listitem")).toHaveLength(1);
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
    await capture("long-name");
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
    await capture("pt-BR-loaded");

    await page.getByRole("button", { name: "Adicionar saudação" }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Nome" }))
      .toHaveAccessibleDescription("Digite um nome entre 1 e 80 caracteres.");
    await capture("pt-BR-invalid-name");
  });
});
