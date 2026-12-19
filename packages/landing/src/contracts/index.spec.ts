import { createLocalAnalytics } from "@quintal/integrations/analytics/local";
import { expect, test } from "vitest";
import { defineSiteEvents, yearlyPerMonth } from "./index.ts";

const events = defineSiteEvents({
  pages: ["home", "privacy"],
  actions: ["start", "app_store"],
  choices: ["groceries", "trip"],
});

test("records page views, the chips people choose and the calls to action they press", () => {
  const { analytics, read } = createLocalAnalytics(events.createAnalytics);
  analytics.pageViewed({ page: "privacy", locale: "pt-BR" });
  analytics.heroChoiceChosen("trip");
  analytics.callToActionClicked({ place: "sticky", action: "app_store" });

  expect(read()).toEqual([
    { event: "page_viewed", properties: { page: "privacy", locale: "pt-BR" } },
    { event: "hero_choice_chosen", properties: { choice: "trip" } },
    { event: "call_to_action_clicked", properties: { place: "sticky", action: "app_store" } },
  ]);
});

test("refuses a page, place, action or chip the site doesn't have", () => {
  const { analytics, read } = createLocalAnalytics(events.createAnalytics);
  expect(() => analytics.pageViewed({ page: "account" as "home", locale: "en" })).toThrow();
  expect(() =>
    analytics.callToActionClicked({ place: "footer" as "hero", action: "start" }),
  ).toThrow();
  expect(() =>
    analytics.callToActionClicked({ place: "hero", action: "mac" as "start" }),
  ).toThrow();
  expect(() => analytics.heroChoiceChosen("household" as "trip")).toThrow();
  expect(read()).toEqual([]);
});

test("the yearly plan's monthly share is rounded to the cent in the plan's currency", () => {
  expect(yearlyPerMonth("pt-BR", { currency: "BRL", yearly: 59.9 })).toBe("R$\u00a04,99");
  expect(yearlyPerMonth("en", { currency: "USD", yearly: 19.99 })).toBe("$1.67");
});
