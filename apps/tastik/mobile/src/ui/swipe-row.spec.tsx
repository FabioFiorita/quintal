import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { SwipeRow, Text } from "./index.ts";

describe("a row with swipe actions", () => {
  const { render } = useScreenRoot();

  test("a rightward drag on a closed row is left to the system's swipe back, and a leftward one still shows Delete", async () => {
    render(
      <SwipeRow actions={[{ label: "Delete", danger: true, onPress: () => {} }]}>
        <Text>Milk</Text>
      </SwipeRow>,
    );
    const row = page.getByTestId("swipe-row");
    await expect
      .element(row)
      .toHaveAttribute("data-drag-from-left", String(Number.MAX_SAFE_INTEGER));
    await expect.element(row).toHaveAttribute("data-drag-from-right", "-10");
    await expect.element(row.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });
});
