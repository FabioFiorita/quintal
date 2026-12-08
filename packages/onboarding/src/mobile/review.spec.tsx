import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { setReducedMotion } from "@quintal/mobile-testing/react-native-reanimated";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { ReviewList } from "./index.ts";

const entering = () =>
  [...document.querySelectorAll("[data-entering]")].map((part) =>
    part.getAttribute("data-entering"),
  );

describe("the review of what a person set up", () => {
  const { render } = useScreenRoot();
  afterEach(() => setReducedMotion(false));

  test("lists each line in the product's words, one after another, and all at once for reduced motion", async () => {
    const rows = [
      { key: "reminder", label: "A reminder at 8:00 AM" },
      { key: "pack", label: "Every dose marked on the pack" },
    ];
    render(<ReviewList rows={rows} />);
    await expect.element(page.getByText("A reminder at 8:00 AM")).toBeVisible();
    await expect.element(page.getByText("Every dose marked on the pack")).toBeVisible();
    expect(entering()).toEqual([
      "FadeInLeft, delay 300, duration 420",
      "FadeInLeft, delay 440, duration 420",
    ]);

    setReducedMotion(true);
    render(<ReviewList key="again" rows={rows} />);
    await expect.poll(entering).toEqual([]);
    await expect.element(page.getByText("Every dose marked on the pack")).toBeVisible();
  });
});
