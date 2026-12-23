import { setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import {
  emitKeyboard,
  keyboardListened,
  reportScroll,
  setPlatform,
} from "@quintal/mobile-testing/react-native";
import {
  setKeyboardVisible,
  setSheetBottom,
} from "@quintal/mobile-testing/react-native-keyboard-controller";
import { setSafeAreaInsets } from "@quintal/mobile-testing/react-native-safe-area-context";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { useState, type ReactNode } from "react";
import { describe, expect, test } from "vitest";
import { Pressable, View } from "react-native";
import { page } from "vitest/browser";
import { ActionScreen, SecondaryAction } from "@quintal/ui/mobile";
import { FormScreen, MainAction, Text, useSheets } from "./index.ts";
import { ListScreen } from "./list-screen.tsx";

const header = 98;

function Window() {
  const { screenLayout, sheet } = useSheets({ closeLabel: "Close" });
  return screenLayout({
    options: sheet("Edit item"),
    children: (
      <ActionScreen>
        <MainAction label="Save" onPress={() => {}} />
      </ActionScreen>
    ),
  });
}

describe("keyboard on the phone", () => {
  const { render } = useScreenRoot();

  const showList = (headerHeight: number | undefined, footer?: ReactNode) =>
    render(
      <HeaderHeightContext value={headerHeight}>
        <ListScreen
          entries={["Milk"]}
          keyOf={(entry) => entry}
          render={(entry) => <Text>{entry}</Text>}
          footer={footer}
        />
      </HeaderHeightContext>,
    );

  const avoiding = () => page.getByTestId("keyboard-avoiding");

  test("under an opaque iPhone bar, a list clears the keyboard by the header's height", async () => {
    setPlatform("ios", "18.6");
    showList(header);
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-offset", String(header));
  });

  test("nothing is painted around a list, so iOS drops that view, finds the list and folds the large title when it scrolls", async () => {
    setPlatform("ios", "27.3");
    showList(header);
    await expect.element(avoiding()).toBeVisible();
    expect(avoiding().element().parentElement?.className).toBe("flex-1");
  });

  test("a list under another screen leaves that screen's keyboard alone", async () => {
    setPlatform("ios", "26.1");
    setRouterHistory({ focused: false });
    showList(header, <Text>Add an item</Text>);
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-avoiding", "false");
    await expect
      .element(page.getByTestId("keyboard-sticky"))
      .toHaveAttribute("data-keyboard-sticky", "false");
  });

  test("a list ends right above its quick-add bar while the keyboard is open", async () => {
    setPlatform("ios", "27.2");
    setSafeAreaInsets({ bottom: 34 });
    setKeyboardVisible(true);
    showList(header, <Text>Add an item</Text>);
    await expect
      .element(page.getByTestId("keyboard-sticky"))
      .toHaveAttribute("data-keyboard-opened-offset", "34");
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-padding", "302");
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

  test("on an iPad, Save in a small window clears the keyboard by the room under that window", async () => {
    await page.viewport(1210, 834);
    setPlatform("ios", "27.2", { pad: true });
    setSheetBottom(702);
    render(<Window />);
    const sticky = page.getByTestId("keyboard-sticky");
    await expect.element(sticky).toHaveAttribute("data-keyboard-opened-offset", "132");
    setSheetBottom(747);
    await expect.poll(() => keyboardListened("keyboardWillShow")).toBe(true);
    emitKeyboard("keyboardWillShow");
    await expect.element(sticky).toHaveAttribute("data-keyboard-opened-offset", "87");
  });

  test("on an iPad, a keyboard that stops below a small window leaves its button where it was", async () => {
    await page.viewport(1210, 834);
    setPlatform("ios", "27.2", { pad: true });
    setSheetBottom(747);
    setKeyboardVisible(true, 69);
    render(<Window />);
    const sticky = page.getByTestId("keyboard-sticky");
    await expect.poll(() => keyboardListened("keyboardWillShow")).toBe(true);
    emitKeyboard("keyboardWillShow");
    await expect.element(sticky).toHaveAttribute("data-keyboard-opened-offset", "69");
  });

  test("on a wide page the main button sits under the fields, not at the bottom of the screen", async () => {
    await page.viewport(1210, 834);
    render(
      <ActionScreen>
        <Text>Name</Text>
        <MainAction label="Save" onPress={() => {}} />
      </ActionScreen>,
    );
    const save = page.getByRole("button", { name: "Save" });
    await expect
      .element(page.getByTestId("keyboard-aware-scroll").getByRole("button"))
      .toBeVisible();
    await page.viewport(414, 800);
    await expect.element(page.getByTestId("keyboard-sticky").getByRole("button")).toBeVisible();
    expect(save.elements()).toHaveLength(1);
  });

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

  function NeedsAName({ Screen }: { Screen: typeof ActionScreen }) {
    const [failedSaves, setFailedSaves] = useState(0);
    const [notes, setNotes] = useState(0);
    return (
      <>
        <Screen failedSaves={failedSaves}>
          <View>
            <div style={{ height: 1500 + notes * 400 }} />
          </View>
          {failedSaves > 0 ? <Text variant="error">Give it a name.</Text> : null}
        </Screen>
        <Pressable accessibilityRole="button" onPress={() => setFailedSaves(failedSaves + 1)}>
          <Text>Save</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setNotes(notes + 1)}>
          <Text>Add notes</Text>
        </Pressable>
      </>
    );
  }

  test.for([
    { name: "pinned-action", Screen: ActionScreen },
    { name: "plain", Screen: FormScreen },
  ])(
    "every failed save on a long $name form reveals the problem, and later growth leaves the scroll alone",
    async ({ Screen }) => {
      render(<NeedsAName Screen={Screen} />);
      const scrollView = page.getByTestId("scroll-view");
      await expect.element(scrollView).toBeInTheDocument();
      const atTheEnd = () => {
        const { scrollTop, scrollHeight, clientHeight } = scrollView.element();
        return scrollHeight - clientHeight - scrollTop;
      };
      for (const attempt of ["first", "second"]) {
        scrollView.element().scrollTop = 0;
        await page.getByRole("button", { name: "Save" }).click();
        await expect.poll(atTheEnd, { message: attempt }).toBeLessThan(1);
      }

      scrollView.element().scrollTop = 40;
      const before = scrollView.element().scrollHeight;
      await page.getByRole("button", { name: "Add notes" }).click();
      await expect.poll(() => scrollView.element().scrollHeight).toBe(before + 400);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      expect(scrollView.element().scrollTop).toBe(40);
    },
  );

  function Steps() {
    const [step, setStep] = useState(1);
    const [failedSaves, setFailedSaves] = useState(0);
    const [missing, setMissing] = useState(false);
    return (
      <ActionScreen scrollKey={step} failedSaves={failedSaves}>
        <Text variant="title">{`Step ${step}`}</Text>
        <View>
          <div style={{ height: 700 }} />
        </View>
        {missing ? <Text variant="error">Pick one to go on.</Text> : null}
        <MainAction
          label="Continue"
          onPress={() => {
            setMissing(true);
            setFailedSaves(failedSaves + 1);
          }}
        />
        <SecondaryAction
          label="Skip"
          onPress={() => {
            setMissing(false);
            setStep(step + 1);
          }}
        />
      </ActionScreen>
    );
  }

  test("a step that just fits scrolls to its problem on the first try, and the next step starts at the top", async () => {
    render(<Steps />);
    await expect.element(page.getByText("Step 1")).toBeVisible();
    const scrollView = () => page.getByTestId("scroll-view").element();
    await page.viewport(414, scrollView().scrollHeight);
    await expect.poll(() => scrollView().clientHeight).toBe(scrollView().scrollHeight);

    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByRole("alert")).toBeInTheDocument();
    await expect.poll(() => scrollView().scrollTop).toBeGreaterThan(0);
    expect(scrollView().scrollTop).toBe(scrollView().scrollHeight - scrollView().clientHeight);

    await page.getByRole("button", { name: "Skip" }).click();
    await expect.element(page.getByText("Step 2")).toBeVisible();
    await page.viewport(414, 500);
    await expect.poll(() => scrollView().clientHeight).toBe(500);
    expect(scrollView().scrollTop).toBe(0);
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

  test("under Android's opaque bar, a list clears the keyboard by the header's height", async () => {
    setPlatform("android");
    showList(header);
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-avoiding", "true");
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-offset", String(header));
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
});
