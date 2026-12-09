import { routerReplacements } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { useTestScreen } from "../../testing/screen.tsx";
import { OpenFirstScreenOnUnknownLink } from "../../ui/index.ts";

const { show } = useTestScreen();

test("a link the app has no screen for opens the first screen instead of Unmatched Route", async () => {
  await show(<OpenFirstScreenOnUnknownLink />);
  await expect.poll(() => routerReplacements()).toEqual(["/"]);
});
