import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FormScreen, Text } from "./index.ts";
import { ListScreen } from "./list-screen.tsx";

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
      <ListScreen
        entries={["Milk"]}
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
