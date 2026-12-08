import { setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { SwipeRow, Text } from "./index.ts";

const outOfReach = String(Number.MAX_SAFE_INTEGER);
const libraryDefault = "10";

describe("a row with swipe actions", () => {
  const { render } = useScreenRoot();

  const showRow = () =>
    render(
      <SwipeRow actions={[{ label: "Delete", danger: true, onPress: () => {} }]}>
        <Text>Milk</Text>
      </SwipeRow>,
    );
  const row = () => page.getByTestId("swipe-row");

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
