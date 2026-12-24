import { afterEach, expect, test, vi } from "vitest";
import { defineSiteEvents } from "../contracts/index.ts";
import { connectSite, type SiteRecordings } from "./startup.ts";

const events = defineSiteEvents({
  pages: ["home", "privacy"],
  actions: ["start"],
  choices: ["trip"],
});

afterEach(() => {
  delete document.body.dataset["page"];
  document.documentElement.lang = "en";
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

test("records the page once a person does something on it, the calls to action pressed on it and its uncaught errors", async () => {
  document.body.dataset["page"] = "home";
  document.documentElement.lang = "pt-BR";
  const link = document.createElement("a");
  link.href = "#start";
  link.dataset["callToAction"] = "hero";
  link.dataset["action"] = "start";
  document.body.append(link);
  let recorded: SiteRecordings | undefined;
  const site = connectSite({
    events,
    postHogKey: "",
    local: () => import("./local.ts"),
    onLocalStart: (read) => {
      recorded = read;
    },
  });

  site.watchPage();
  window.dispatchEvent(new ErrorEvent("error", { error: new Error("The demo didn't open") }));
  await expect.poll(() => recorded?.errors().length).toBe(1);
  expect(recorded?.analytics()).toEqual([]);
  link.click();
  link.click();

  await expect
    .poll(() => recorded?.analytics())
    .toEqual([
      { event: "page_viewed", properties: { page: "home", locale: "pt-BR", source: "site" } },
      { event: "call_to_action_clicked", properties: { place: "hero", action: "start" } },
      { event: "call_to_action_clicked", properties: { place: "hero", action: "start" } },
    ]);
  expect(recorded?.errors()).toEqual([
    { message: "The demo didn't open", where: "page", page: "home" },
  ]);
});

test("asks for the PostHog key when a build has neither a key nor the local integrations", async () => {
  const failed = vi.spyOn(console, "error").mockImplementation(() => {});
  const { analytics } = connectSite({
    events,
    postHogKey: "",
    local: undefined,
    onLocalStart: () => {},
  });

  analytics.heroChoiceChosen("trip");

  await expect.poll(() => String(failed.mock.calls[0]?.[0])).toContain("Set PUBLIC_POSTHOG_KEY");
});
