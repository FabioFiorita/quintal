import { expect, test } from "vitest";
import { yearlyPerMonth } from "./index.ts";

test("the yearly plan's monthly share is rounded to the cent in the plan's currency", () => {
  expect(yearlyPerMonth("pt-BR", { currency: "BRL", yearly: 59.9 })).toBe("R$\u00a04,99");
  expect(yearlyPerMonth("en", { currency: "USD", yearly: 19.99 })).toBe("$1.67");
});
