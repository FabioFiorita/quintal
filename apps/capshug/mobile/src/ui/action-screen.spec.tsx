import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { useState } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { ActionScreen, Button, MainAction, Sheet, Text } from "./index.ts";

const pinned = () => page.getByTestId("keyboard-sticky");
const scrolled = () => page.getByTestId("keyboard-aware-scroll");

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

  test("pins the main action below the fields, while other buttons stay with the fields", async () => {
    render(
      <ActionScreen>
        <Text>Name</Text>
        <MainAction label="Save" onPress={() => undefined} />
        <Button kind="danger" label="Delete" onPress={() => undefined} />
      </ActionScreen>,
    );
    await expect.element(pinned().getByRole("button", { name: "Save" })).toBeVisible();
    await expect.element(scrolled().getByRole("button", { name: "Delete" })).toBeVisible();
    expect(scrolled().getByRole("button", { name: "Save" }).elements()).toHaveLength(0);
  });

  test("when the first of two main actions leaves, the other stays pinned", async () => {
    render(<TwoSteps />);
    await page.getByRole("button", { name: "Skip" }).click();
    await expect.element(page.getByRole("button", { name: "Continue" })).not.toBeInTheDocument();
    await expect.element(pinned().getByRole("button", { name: "Add by hand" })).toBeVisible();
  });

  test("a sheet opened over the screen keeps its own buttons, and the screen's action stays pinned", async () => {
    render(
      <ActionScreen>
        <MainAction label="Save" onPress={() => undefined} />
        <Sheet open title="Rename" closeLabel="Close" onClose={() => undefined}>
          <Button label="Rename" onPress={() => undefined} />
          <MainAction label="Done" onPress={() => undefined} />
        </Sheet>
      </ActionScreen>,
    );
    await expect.element(page.getByRole("button", { name: "Rename" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Done" })).toBeVisible();
    await expect.element(pinned().getByRole("button", { name: "Save" })).toBeVisible();
    expect(pinned().getByRole("button", { name: "Done" }).elements()).toHaveLength(0);
  });
});
