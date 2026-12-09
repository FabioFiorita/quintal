import { reportScroll } from "@quintal/mobile-testing/react-native";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { Component, useState, type ReactNode } from "react";
import { View } from "react-native";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { ActionScreen, Button, MainAction, SecondaryAction, Sheet, Text } from "./index.ts";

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
const bar = () => document.querySelector('[data-safe-area-edges="bottom"]');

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

  test("a second choice sits pinned right under the main one, and only a real button can go there", async () => {
    render(
      <ActionScreen>
        <Text>Photo of box or prescription</Text>
        <MainAction label="Take a photo" onPress={() => undefined} />
        <SecondaryAction label="Choose a photo" onPress={() => undefined} />
      </ActionScreen>,
    );
    const take = pinned().getByRole("button", { name: "Take a photo" });
    const choose = pinned().getByRole("button", { name: "Choose a photo" });
    await expect.element(take).toBeVisible();
    await expect.element(choose).toBeVisible();
    expect(
      take.element().compareDocumentPosition(choose.element()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(scrolled().getByRole("button").elements()).toHaveLength(0);
  });

  test("the bar shows an edge while fields continue under it, and none once they all fit above it", async () => {
    render(
      <ActionScreen>
        {Array.from({ length: 120 }, (_, line) => (
          <View key={line}>
            <Text>{`Field ${line + 1}`}</Text>
          </View>
        ))}
        <MainAction label="Save" onPress={() => undefined} />
      </ActionScreen>,
    );
    await expect.element(pinned().getByRole("button", { name: "Save" })).toBeVisible();
    await expect.poll(() => bar()?.className).toContain("border-border");
    const scrollView = scrolled().getByTestId("scroll-view").element();
    reportScroll(scrollView, {
      contentOffset: { x: 0, y: scrollView.scrollHeight - scrollView.clientHeight },
      contentSize: { width: 0, height: scrollView.scrollHeight },
      layoutMeasurement: { width: 0, height: scrollView.clientHeight },
      contentInset: { top: 0, left: 0, bottom: 0, right: 0 },
    });
    await expect.poll(() => bar()?.className).toContain("border-transparent");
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
