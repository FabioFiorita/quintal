import type { Theme } from "expo-router";
import { describe, expect, test } from "vitest";
import {
  headerOverlap,
  keyboardOffset,
  navigationTheme,
  pixels,
  sheetOptions,
  sheetSurface,
  sheetVariables,
  stackOptions,
} from "./navigation.ts";

const colors = {
  background: "theme background",
  foreground: "theme foreground",
  card: "theme card",
  border: "theme border",
  selected: "theme selected",
};

const iPhone = { platform: "ios", version: "26.1" };
const olderIPhone = { platform: "ios", version: "18.6" };
const android = { platform: "android", version: 36 };

const base: Theme = {
  dark: false,
  colors: {
    primary: "blue",
    background: "grey",
    card: "white",
    text: "black",
    border: "silver",
    notification: "red",
  },
  fonts: {
    regular: { fontFamily: "System", fontWeight: "400" },
    medium: { fontFamily: "System", fontWeight: "500" },
    bold: { fontFamily: "System", fontWeight: "600" },
    heavy: { fontFamily: "System", fontWeight: "700" },
  },
};

describe("stack headers", () => {
  test("the back button is only the chevron, not the previous screen's title", () => {
    for (const device of [iPhone, android]) {
      expect(stackOptions({ headingFont: "Figtree", colors, device })).toMatchObject({
        headerBackButtonDisplayMode: "minimal",
      });
    }
  });

  test("on the iPhone no colour sits behind the bar, so iOS draws its own Liquid Glass bar", () => {
    const options = stackOptions({ headingFont: "Figtree", colors, device: iPhone });
    expect(options.headerStyle).toEqual({});
    expect(options.headerLargeStyle).toEqual({});
    expect(options.headerTitleStyle).toEqual({ fontFamily: "Figtree", color: colors.foreground });
  });

  test("on Android the bar is the screen's background, so titles stay readable", () => {
    const options = stackOptions({ headingFont: "Figtree", colors, device: android });
    expect(options.headerStyle).toEqual({ backgroundColor: colors.background });
    expect(options.contentStyle).toEqual({ backgroundColor: colors.background });
  });
});

describe("navigation theme", () => {
  test("follows the app's dark scheme, so the iPhone draws dark glass on dark screens", () => {
    const theme = navigationTheme({ dark: true, colors, base: { ...base, dark: true } });
    expect(theme.dark).toBe(true);
    expect(theme.colors).toMatchObject({
      background: colors.background,
      card: colors.background,
      text: colors.foreground,
      border: colors.border,
      primary: colors.selected,
      notification: "red",
    });
    expect(theme.fonts).toBe(base.fonts);
  });

  test("follows the light scheme too", () => {
    expect(navigationTheme({ dark: false, colors, base }).dark).toBe(false);
  });
});

describe("sheets", () => {
  test("lift onto the card surface in dark mode and keep the background in light mode", () => {
    expect(sheetSurface({ dark: true, colors })).toBe(colors.card);
    expect(sheetSurface({ dark: false, colors })).toBe(colors.background);
    expect(sheetVariables(colors.card)).toEqual({
      "--background": colors.card,
      "--color-background": colors.card,
    });
  });

  test("open as a modal with a close button in the top-left corner", () => {
    const close = () => null;
    expect(
      sheetOptions({ title: "New list", surface: colors.card, close, device: iPhone }),
    ).toEqual({
      title: "New list",
      presentation: "modal",
      headerLargeTitle: false,
      headerLeft: close,
      headerTitleAlign: "center",
      contentStyle: { backgroundColor: colors.card },
    });
  });

  test("on Android the sheet's bar takes the sheet's surface, so bar and body match", () => {
    expect(
      sheetOptions({ title: "New list", surface: colors.card, close: undefined, device: android }),
    ).toMatchObject({ headerStyle: { backgroundColor: colors.card }, headerTitleAlign: "center" });
  });

  test("a short sheet opens at the height of its content, on iPhone and Android alike, and draws its own title", () => {
    for (const device of [iPhone, android]) {
      expect(
        sheetOptions({
          title: "Correct stock",
          surface: colors.card,
          close: undefined,
          device,
          height: "content",
          cornerRadius: 36,
        }),
      ).toEqual({
        title: "Correct stock",
        presentation: "formSheet",
        sheetAllowedDetents: "fitToContents",
        sheetCornerRadius: 36,
        sheetGrabberVisible: true,
        sheetResizeAnimationEnabled: false,
        headerShown: false,
        contentStyle: { backgroundColor: colors.card },
      });
    }
  });

  test("reads the app's sheet radius whether the theme gives pixels or rem", () => {
    expect(pixels(36.4)).toBe(36.4);
    expect(pixels("10px")).toBe(10);
    expect(pixels("2.275rem")).toBeCloseTo(36.4);
    expect(pixels(undefined)).toBeUndefined();
  });
});

describe("keyboard offset", () => {
  test("is the header height under an opaque iPhone bar, which pushes the screen down", () => {
    expect(keyboardOffset({ device: olderIPhone, headerHeight: 98 })).toBe(98);
  });

  test("is zero under the Liquid Glass bar, which the screen already extends beneath", () => {
    expect(keyboardOffset({ device: iPhone, headerHeight: 98 })).toBe(0);
  });

  test("is the header height under Android's opaque bar, since the window no longer shrinks for the keyboard", () => {
    expect(keyboardOffset({ device: android, headerHeight: 64 })).toBe(64);
  });

  test("is zero on screens without a header", () => {
    expect(keyboardOffset({ device: olderIPhone, headerHeight: undefined })).toBe(0);
    expect(keyboardOffset({ device: android, headerHeight: undefined })).toBe(0);
  });
});

describe("header overlap", () => {
  test("is the header height under the Liquid Glass bar, which lies over the top of the screen", () => {
    expect(headerOverlap({ device: iPhone, headerHeight: 98 })).toBe(98);
  });

  test("is zero under an opaque bar, which sits above the screen", () => {
    expect(headerOverlap({ device: olderIPhone, headerHeight: 98 })).toBe(0);
    expect(headerOverlap({ device: android, headerHeight: 64 })).toBe(0);
  });

  test("is zero on screens without a header", () => {
    expect(headerOverlap({ device: iPhone, headerHeight: undefined })).toBe(0);
  });
});
