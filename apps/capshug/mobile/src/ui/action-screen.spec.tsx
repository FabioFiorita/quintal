import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { useState } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { ActionScreen, Button, MainAction } from "./index.ts";

const pinned = () => page.getByTestId("keyboard-sticky");

function TwoSteps() {
  const [first, setFirst] = useState(true);
  return (
    <ActionScreen>
      <Button kind="secondary" label="Skip" onPress={() => setFirst(false)} />
      {first ? <MainAction label="Continue" onPress={() => undefined} /> : null}
      <MainAction label="Add by hand" onPress={() => undefined} />
    </ActionScreen>
  );
}

describe("a screen whose job ends in one main action", () => {
  const { render } = useScreenRoot();

  test("when the first of two main actions leaves, the other stays pinned", async () => {
    render(<TwoSteps />);
    await page.getByRole("button", { name: "Skip" }).click();
    await expect.element(page.getByRole("button", { name: "Continue" })).not.toBeInTheDocument();
    await expect.element(pinned().getByRole("button", { name: "Add by hand" })).toBeVisible();
  });
});
