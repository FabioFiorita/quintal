import { setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import {
  emitKeyboard,
  keyboardListened,
  reportScroll,
  setPlatform,
} from "@quintal/mobile-testing/react-native";
import { setKeyboardVisible } from "@quintal/mobile-testing/react-native-keyboard-controller";
import { setSafeAreaInsets } from "@quintal/mobile-testing/react-native-safe-area-context";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { useState } from "react";
import { describe, expect, test } from "vitest";
import { Pressable, View } from "react-native";
import { page } from "vitest/browser";
import { ActionScreen } from "@quintal/ui/mobile";
import { FormScreen, MainAction, Text } from "./index.ts";
import { ListScreen, ReorderScreen } from "./list-screen.tsx";

const header = 98;

describe("keyboard on the phone", () => {
  const { render } = useScreenRoot();

  const showList = (headerHeight: number | undefined) =>
    render(
      <HeaderHeightContext value={headerHeight}>
        <ListScreen
          entries={["Milk"]}
          keyOf={(entry) => entry}
          render={(entry) => <Text>{entry}</Text>}
          footer={<Text>Add an item</Text>}
        />
      </HeaderHeightContext>,
    );

  const avoiding = () => page.getByTestId("keyboard-avoiding");

  test("under an opaque iPhone bar, the quick-add bar rises by the header's height above the keyboard", async () => {
    setPlatform("ios", "18.6");
    showList(header);
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-offset", String(header));
  });

  test("the quick-add bar rides on the keyboard on its own, outside the list's room for it", async () => {
    setPlatform("ios", "26.1");
    showList(header);
    await expect
      .element(page.getByTestId("keyboard-sticky").getByText("Add an item"))
      .toBeInTheDocument();
    await expect.element(avoiding().getByText("Add an item")).not.toBeInTheDocument();
    await expect.element(avoiding().getByText("Milk")).toBeInTheDocument();
  });

  test("a list under another screen leaves that screen's keyboard alone", async () => {
    setPlatform("ios", "26.1");
    setRouterHistory({ focused: false });
    showList(header);
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-avoiding", "false");
    await expect
      .element(page.getByTestId("keyboard-sticky"))
      .toHaveAttribute("data-keyboard-sticky", "false");
  });

  test("a list in front makes room for its keyboard", async () => {
    setPlatform("ios", "26.1");
    showList(header);
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-avoiding", "true");
    await expect
      .element(page.getByTestId("keyboard-sticky"))
      .toHaveAttribute("data-keyboard-sticky", "true");
  });

  test("a pinned Save rides the keyboard without the home-indicator room, and rises by exactly that room, so it sits fully above the keyboard", async () => {
    setPlatform("ios", "27.2");
    setSafeAreaInsets({ bottom: 34 });
    render(
      <ActionScreen>
        <Text>Name</Text>
        <MainAction label="Save" onPress={() => undefined} />
      </ActionScreen>,
    );
    const sticky = page.getByTestId("keyboard-sticky");
    await expect.element(sticky.getByRole("button", { name: "Save" })).toBeVisible();
    expect(sticky.element().querySelector('[data-safe-area-edges="bottom"]')).toBeNull();
    expect(sticky.element().nextElementSibling).toHaveAttribute("data-safe-area-edges", "bottom");
    await expect.element(sticky).toHaveAttribute("data-keyboard-opened-offset", "34");
  });

  test("a focused field stops clear of the pinned Save, past the space under its text, so its border never touches the bar's line", async () => {
    render(
      <ActionScreen>
        <Text>Name</Text>
        <MainAction label="Save" onPress={() => undefined} />
      </ActionScreen>,
    );
    const scroll = page.getByTestId("keyboard-aware-scroll");
    await expect.element(scroll).toBeVisible();
    expect(
      Number(scroll.element().getAttribute("data-keyboard-bottom-offset")),
    ).toBeGreaterThanOrEqual(24);
  });

  function GrowsAboveTheField() {
    const [lines, setLines] = useState(1);
    return (
      <>
        <Pressable accessibilityRole="button" onPress={() => setLines(12)}>
          <Text>Grow</Text>
        </Pressable>
        {Array.from({ length: lines }, (_, line) => (
          <Text key={line}>Preview line {line + 1}</Text>
        ))}
        <MainAction label="Save" onPress={() => undefined} />
      </>
    );
  }

  const assured = () =>
    Number(
      page
        .getByTestId("keyboard-aware-scroll")
        .element()
        .getAttribute("data-focused-input-assured"),
    );

  test("while typing, content that grows above the field asks the scroll to keep the field above the keyboard and Save", async () => {
    setKeyboardVisible(true);
    render(
      <ActionScreen>
        <GrowsAboveTheField />
      </ActionScreen>,
    );
    await expect.element(page.getByText("Preview line 1")).toBeVisible();
    const before = assured();
    await page.getByRole("button", { name: "Grow" }).click();
    await expect.element(page.getByText("Preview line 12")).toBeInTheDocument();
    await expect.poll(assured).toBeGreaterThan(before);
  });

  test("with the keyboard closed, growing content leaves the scroll where the person put it", async () => {
    render(
      <ActionScreen>
        <GrowsAboveTheField />
      </ActionScreen>,
    );
    await page.getByRole("button", { name: "Grow" }).click();
    await expect.element(page.getByText("Preview line 12")).toBeInTheDocument();
    expect(assured()).toBe(0);
  });

  test("a screen with a pinned action under another screen leaves that screen's keyboard alone", async () => {
    setPlatform("ios", "26.1");
    setRouterHistory({ focused: false });
    render(
      <ActionScreen>
        <Text>Name</Text>
      </ActionScreen>,
    );
    await expect
      .element(page.getByTestId("keyboard-aware-scroll"))
      .toHaveAttribute("data-keyboard-aware", "false");
    await expect
      .element(page.getByTestId("keyboard-sticky"))
      .toHaveAttribute("data-keyboard-sticky", "false");
  });

  test("on Android a form under another screen leaves that screen's keyboard alone", async () => {
    setPlatform("android");
    setRouterHistory({ focused: false });
    render(
      <FormScreen>
        <Text>Name</Text>
      </FormScreen>,
    );
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-avoiding", "false");
  });

  test("under the Liquid Glass bar, the screen already starts at the top, so nothing is added", async () => {
    setPlatform("ios", "26.1");
    showList(header);
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-offset", "0");
  });

  test("without a header, nothing is added", async () => {
    setPlatform("ios", "18.6");
    showList(undefined);
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-offset", "0");
  });

  test("under Android's opaque bar, the quick-add bar rises by the header's height above the keyboard", async () => {
    setPlatform("android");
    showList(header);
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-avoiding", "true");
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-offset", String(header));
  });

  test("on the iPhone a form's scroll view is the screen itself, so the header finds it, and makes room for the keyboard", async () => {
    setPlatform("ios", "26.1");
    render(
      <FormScreen>
        <Text>Name</Text>
      </FormScreen>,
    );
    await expect
      .element(page.getByTestId("scroll-view"))
      .toHaveAttribute("data-keyboard-insets", "true");
    expect(avoiding().query()).toBeNull();
  });

  test("on the iPhone the keyboard leaves a form where it is, instead of pushing it under the header", async () => {
    setPlatform("ios", "26.1");
    render(
      <FormScreen>
        <Text>Name</Text>
      </FormScreen>,
    );
    await expect
      .element(page.getByTestId("scroll-view"))
      .toHaveAttribute("data-scroll-to-overflow", "true");
  });

  test("on the iPhone a form the keyboard left past its end goes back to where it was once the keyboard closes", async () => {
    setPlatform("ios", "26.1");
    render(
      <FormScreen>
        {Array.from({ length: 150 }, (_, line) => (
          <View key={line}>
            <Text>Notes</Text>
          </View>
        ))}
      </FormScreen>,
    );
    await expect.poll(() => keyboardListened("keyboardWillHide")).toBe(true);
    const scrollView = page.getByTestId("scroll-view").element() as HTMLElement;
    const place = (y: number, keyboard: number) => ({
      contentOffset: { x: 0, y },
      contentSize: { width: 390, height: 1600 },
      layoutMeasurement: { width: 390, height: 852 },
      contentInset: { top: 0, left: 0, bottom: keyboard, right: 0 },
    });
    reportScroll(scrollView, place(766, 0));
    emitKeyboard("keyboardWillShow");
    reportScroll(scrollView, place(886, 336));
    emitKeyboard("keyboardWillHide");
    await expect.poll(() => scrollView.scrollTop).toBe(766);
  });

  test("on Android a form keeps padding itself above the keyboard", async () => {
    setPlatform("android");
    render(
      <FormScreen>
        <Text>Name</Text>
      </FormScreen>,
    );
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-avoiding", "true");
  });

  test("swiping down a list pulls the keyboard away with the finger", async () => {
    setPlatform("ios", "26.1");
    showList(header);
    await expect
      .element(page.getByTestId("list"))
      .toHaveAttribute("data-keyboard-dismiss", "interactive");
  });

  test("swiping down a reorderable list pulls the keyboard away with the finger", async () => {
    setPlatform("ios", "26.1");
    render(
      <ReorderScreen
        groups={[{ key: "untagged", entries: ["Milk"] }]}
        keyOf={(entry) => entry}
        render={(entry) => <Text>{entry}</Text>}
        onReorder={() => {}}
        footer={<Text>Add an item</Text>}
      />,
    );
    await expect
      .element(page.getByTestId("list"))
      .toHaveAttribute("data-keyboard-dismiss", "interactive");
  });
});
