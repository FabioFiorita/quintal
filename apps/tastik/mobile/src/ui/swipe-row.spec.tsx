import { setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { setReducedMotion } from "@quintal/mobile-testing/react-native-reanimated";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { SwipeRow, Text } from "./index.ts";

const outOfReach = String(Number.MAX_SAFE_INTEGER);
const libraryDefault = "10";

describe("a row with swipe actions", () => {
  const { render } = useScreenRoot();
  afterEach(() => setReducedMotion(false));

  const showRow = (onPress = vi.fn()) =>
    render(
      <SwipeRow actions={[{ label: "Delete", danger: true, onPress }]}>
        <Text>Milk</Text>
      </SwipeRow>,
    );
  const row = () => page.getByTestId("swipe-row");

  test.each([false, true])(
    "Delete follows the swipe and hides after pressing it (reduced motion: %s)",
    async (reduced) => {
      setReducedMotion(reduced);
      const onDelete = vi.fn();
      showRow(onDelete);
      const action = row().getByRole("button", { name: "Delete" });
      await expect.element(action).toBeInTheDocument();
      const { swipeTo } = row().element() as HTMLDivElement & {
        swipeTo: (progress: number) => void;
      };
      const opacity = () =>
        getComputedStyle(action.element().parentElement!.parentElement!).opacity;
      expect(opacity()).toBe("0");
      swipeTo(0.5);
      await expect.poll(opacity).toBe(reduced ? "1" : "0.5");
      swipeTo(1);
      await expect.poll(opacity).toBe("1");
      await action.click();
      expect(onDelete).toHaveBeenCalledOnce();
      await expect.poll(opacity).toBe("0");
    },
  );

  test.each([
    { platform: "ios", version: "26.1", canGoBack: true, fromLeft: outOfReach },
    { platform: "ios", version: "26.1", canGoBack: false, fromLeft: libraryDefault },
    { platform: "ios", version: "18.6", canGoBack: true, fromLeft: libraryDefault },
    { platform: "android", version: undefined, canGoBack: true, fromLeft: libraryDefault },
  ] as const)(
    "on $platform $version with a screen under it ($canGoBack), a rightward drag on a closed row starts at $fromLeft",
    async ({ platform, version, canGoBack, fromLeft }) => {
      setPlatform(platform, version);
      setRouterHistory({ canGoBack });
      showRow();
      await expect.element(row()).toHaveAttribute("data-drag-from-left", fromLeft);
      await expect.element(row()).toHaveAttribute("data-drag-from-right", "-10");
      await expect.element(row().getByRole("button", { name: "Delete" })).toBeInTheDocument();
    },
  );
});
