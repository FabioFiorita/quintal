import { describe, expect, test } from "vitest";
import {
  headerOverlap,
  keyboardOffset,
  pixels,
  sheetOptions,
  sheetStepOptions,
} from "./navigation.ts";

const iPhone = { platform: "ios", version: "26.1" };
const olderIPhone = { platform: "ios", version: "18.6" };
const android = { platform: "android", version: 36 };

describe("sheets", () => {
  test("reads the app's sheet radius whether the theme gives pixels or rem", () => {
    expect(pixels(36.4)).toBe(36.4);
    expect(pixels("10px")).toBe(10);
    expect(pixels("2.275rem")).toBeCloseTo(36.4);
    expect(pixels(undefined)).toBeUndefined();
  });

  test("centre in a window on an iPad and cover the page on an iPhone, and their steps push inside them", () => {
    const sheet = (device: typeof iPhone & { tablet?: boolean }) =>
      sheetOptions({ title: "Add", surface: "white", close: undefined, device });
    const iPad = { ...iPhone, tablet: true };
    expect(sheet(iPhone).presentation).toBe("modal");
    expect(sheet(iPad)).toMatchObject({
      presentation: "formSheet",
      headerStyle: { backgroundColor: "white" },
    });
    expect(sheetStepOptions(sheet(iPhone), iPhone)).not.toHaveProperty("headerTransparent");
    expect(sheetStepOptions(sheet(iPad), iPad)).toMatchObject({
      presentation: "card",
      headerTransparent: true,
    });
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
