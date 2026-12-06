import { windowBackground } from "@quintal/mobile-testing/expo-system-ui";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { setThemeVariables, Uniwind } from "@quintal/mobile-testing/uniwind";
import { describe, expect, test } from "vitest";
import { AppRoot, Text } from "./index.ts";

const paper = "#f4efe6";
const night = "#1c1a17";

describe("the window behind every screen", () => {
  const { render } = useScreenRoot();

  const showApp = () => {
    setThemeVariables({
      light: { "--color-background": paper },
      dark: { "--color-background": night },
    });
    render(
      <AppRoot>
        <Text>Groceries</Text>
      </AppRoot>,
    );
  };

  test("in light mode, the window shows the light background", async () => {
    showApp();
    await expect.poll(windowBackground).toBe(paper);
  });

  test("in dark mode, the window shows the dark background, so swiping back reveals no light strip", async () => {
    Uniwind.setTheme("dark");
    showApp();
    await expect.poll(windowBackground).toBe(night);
  });

  test("switching the phone between light and dark repaints the window", async () => {
    showApp();
    await expect.poll(windowBackground).toBe(paper);
    Uniwind.setTheme("dark");
    await expect.poll(windowBackground).toBe(night);
    Uniwind.setTheme("light");
    await expect.poll(windowBackground).toBe(paper);
  });
});
