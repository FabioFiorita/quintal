import { expect, test } from "vitest";
import { landingEventSchemas, yearlyPerMonth } from "./index.ts";

const schemas = landingEventSchemas({
  actions: ["start", "app_store"],
  choices: ["groceries", "trip"],
});

test("a call to action names its place and one of the site's own actions", () => {
  expect(schemas.call_to_action_clicked.parse({ place: "sticky", action: "start" })).toEqual({
    place: "sticky",
    action: "start",
  });
  expect(() =>
    schemas.call_to_action_clicked.parse({ place: "footer", action: "start" }),
  ).toThrow();
  expect(() => schemas.call_to_action_clicked.parse({ place: "hero", action: "mac" })).toThrow();
});

test("a hero choice is one of the site's own chips", () => {
  expect(schemas.hero_choice_chosen.parse({ choice: "trip" })).toEqual({ choice: "trip" });
  expect(() => schemas.hero_choice_chosen.parse({ choice: "household" })).toThrow();
});

test("the yearly plan's monthly share is rounded to the cent in the plan's currency", () => {
  expect(yearlyPerMonth("pt-BR", { currency: "BRL", yearly: 59.9 })).toBe("R$\u00a04,99");
  expect(yearlyPerMonth("en", { currency: "USD", yearly: 19.99 })).toBe("$1.67");
});
