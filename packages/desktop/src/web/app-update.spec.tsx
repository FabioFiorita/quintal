import { createTranslator } from "@quintal/i18n";
import { createLanguage } from "@quintal/i18n/language";
import { screenWording } from "@quintal/ui/wording";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { AppUpdateState } from "../contracts/updates.ts";
import { desktopWording } from "../locales/index.ts";
import { AppUpdateButton } from "./button.tsx";
import { AppUpdateSettings } from "./row.tsx";
import { appUpdateStore } from "./store.ts";

const words = desktopWording("Example");
const { LanguageProvider } = createLanguage(
  createTranslator({
    en: { ...screenWording.en, ...words.en },
    "pt-BR": { ...screenWording["pt-BR"], ...words["pt-BR"] },
  }),
);

let root: Root | undefined;
afterEach(() => root?.unmount());

function show(first: AppUpdateState) {
  let state: unknown = first;
  let hear: (state: unknown) => void = () => undefined;
  const calls = { checks: 0, installs: 0 };
  const updates = appUpdateStore({
    running: "5.0.0",
    read: async () => state,
    check: async () => void (calls.checks += 1),
    install: async () => void (calls.installs += 1),
    onState: (listener) => {
      hear = listener;
      return () => undefined;
    },
  });
  const container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  root.render(
    <LanguageProvider locale="en">
      <AppUpdateButton updates={updates} />
      <AppUpdateSettings updates={updates} />
    </LanguageProvider>,
  );
  return {
    calls,
    send: (next: AppUpdateState) =>
      act(async () => {
        state = next;
        hear(next);
      }),
  };
}

const row = () => page.getByRole("status");
const restart = () => page.getByRole("button", { name: /^Restart to update/ });

test("shows the download, offers a restart once it is ready, and spins while it restarts", async () => {
  const { calls, send } = show({ status: "downloading", version: "5.0.1" });
  await expect.element(row()).toHaveTextContent("Downloading version 5.0.1…");
  expect(restart().query()).toBeNull();
  await send({ status: "ready", version: "5.0.1" });
  await expect
    .element(row())
    .toHaveTextContent("Version 5.0.1 is ready. It will install when you quit Example.");
  await restart().click();
  await page.getByRole("button", { name: "Restart now" }).click();
  expect(calls).toEqual({ checks: 0, installs: 2 });
  await send({ status: "restarting", version: "5.0.1" });
  const restarting = page.getByRole("button", { name: "Restarting to finish the update…" });
  await expect.element(restarting).toHaveAttribute("aria-busy", "true");
});

test("checks when it is first shown, and offers Try again after a failure", async () => {
  const { calls, send } = show({ status: "idle" });
  await expect.poll(() => calls.checks).toBe(1);
  await send({ status: "failed", step: "check" });
  await expect.element(row()).toHaveTextContent("Example couldn't check for updates.");
  await page.getByRole("button", { name: "Try again" }).click();
  await send({ status: "failed", step: "download" });
  await expect.element(row()).toHaveTextContent("The update didn't download.");
  await page.getByRole("button", { name: "Try again" }).click();
  expect(calls.checks).toBe(3);
});
