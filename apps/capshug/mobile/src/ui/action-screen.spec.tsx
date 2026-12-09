import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { Component, useState, type ReactNode } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { ActionScreen, Button, MainAction, Sheet, Text } from "./index.ts";

class Stopped extends Component<{ children: ReactNode }, { message?: string }> {
  override state: { message?: string } = {};

  static getDerivedStateFromError(error: Error) {
    return { message: error.message };
  }

  override render() {
    return this.state.message ? <p>{this.state.message}</p> : this.props.children;
  }
}

const pinned = () => page.getByTestId("keyboard-sticky");
const scrolled = () => page.getByTestId("keyboard-aware-scroll");

function SaveInAnotherFile() {
  return <Button label="Save" onPress={() => undefined} />;
}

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

  test("a primary Button among the fields, even from another component, stops the screen and says to use MainAction", async () => {
    render(
      <Stopped>
        <ActionScreen>
          <Text>Name</Text>
          <SaveInAnotherFile />
        </ActionScreen>
      </Stopped>,
    );
    await expect.element(page.getByText(/goes in MainAction/)).toBeVisible();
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

  test("when one of two main actions leaves, the other stays pinned", async () => {
    render(<TwoSteps />);
    await expect.element(pinned().getByRole("button", { name: "Add by hand" })).toBeVisible();
    await page.getByRole("button", { name: "Skip" }).click();
    await expect.element(pinned().getByRole("button", { name: "Add by hand" })).toBeVisible();
  });

  test("a page with no main action has no empty bar at the bottom", async () => {
    render(
      <ActionScreen>
        <Text>Members</Text>
      </ActionScreen>,
    );
    await expect.element(page.getByText("Members")).toBeVisible();
    expect(pinned().element().children).toHaveLength(0);
  });

  test("under a sheet's header the fields start right below it, without a second strip for the status bar", async () => {
    render(
      <HeaderHeightContext value={56}>
        <ActionScreen>
          <MainAction label="Save" onPress={() => undefined} />
        </ActionScreen>
      </HeaderHeightContext>,
    );
    await expect.element(pinned().getByRole("button", { name: "Save" })).toBeVisible();
    expect(document.querySelectorAll('[data-safe-area-edges="top"]')).toHaveLength(0);
  });

  test("without a header, the screen keeps clear of the status bar", async () => {
    render(
      <ActionScreen>
        <MainAction label="Get started" onPress={() => undefined} />
      </ActionScreen>,
    );
    await expect.element(pinned().getByRole("button", { name: "Get started" })).toBeVisible();
    expect(document.querySelectorAll('[data-safe-area-edges="top"]')).toHaveLength(1);
  });
});
