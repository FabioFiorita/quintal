import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "./testing.tsx";

const windowButtons = { left: 10, top: 14, right: 76, bottom: 42 };

function controlsUnderWindowButtons() {
  return [...document.querySelectorAll<HTMLElement>("a, button, input, [role=button]")]
    .filter((control) => {
      const box = control.getBoundingClientRect();
      return (
        box.width > 0 &&
        box.height > 0 &&
        box.left < windowButtons.right &&
        box.right > windowButtons.left &&
        box.top < windowButtons.bottom &&
        box.bottom > windowButtons.top
      );
    })
    .map((control) => control.getAttribute("aria-label") ?? control.textContent);
}

const heading = () => page.getByRole("heading", { level: 1 });
const lists = [{ name: "Groceries", kind: "simple" as const }];

describe("the Mac window, whose buttons sit over the top left of the app", () => {
  const { open } = useTestApp(1100);
  beforeEach(() => document.documentElement.classList.add("titlebar-inset"));
  afterEach(() => document.documentElement.classList.remove("titlebar-inset"));

  test("keeps every control clear of them with the lists shown, hidden, and in a narrow window", async () => {
    open("/", { lists });
    await expect.element(heading()).toHaveTextContent("Groceries");
    expect(controlsUnderWindowButtons()).toEqual([]);

    await page.getByRole("button", { name: "Show or hide your lists" }).click();
    await expect
      .poll(() =>
        document.querySelector("[data-slot=sidebar][data-state]")?.getAttribute("data-state"),
      )
      .toBe("collapsed");
    await expect.poll(controlsUnderWindowButtons).toEqual([]);

    await page.viewport(480, 760);
    await expect.poll(controlsUnderWindowButtons).toEqual([]);
    await page.getByRole("button", { name: "Show or hide your lists" }).click();
    await expect.element(page.getByRole("link", { name: "Tastik, your lists" })).toBeVisible();
    await expect.poll(controlsUnderWindowButtons).toEqual([]);
  });

  test("keeps every control clear of them on sign-in and on the wide paywall", async () => {
    open("/sign-in", { signedOut: true });
    await expect.element(heading()).toBeVisible();
    expect(controlsUnderWindowButtons()).toEqual([]);

    open("/subscribe", { subscribed: false });
    await expect.element(page.getByRole("link", { name: "Tastik, your lists" })).toBeVisible();
    expect(controlsUnderWindowButtons()).toEqual([]);
  });
});

describe("a browser, which draws its own window buttons", () => {
  const { open } = useTestApp(1100);

  test("keeps the brand at the top left", async () => {
    open("/", { lists });
    await expect.element(heading()).toHaveTextContent("Groceries");
    const brand = page.getByRole("link", { name: "Tastik, your lists" }).element();
    expect(brand.getBoundingClientRect().left).toBeLessThan(windowButtons.left + 10);
  });
});
