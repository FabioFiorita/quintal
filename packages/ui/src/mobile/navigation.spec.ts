import { describe, expect, test } from "vitest";
import { headerOverlap, keyboardOffset, stackOptions } from "./navigation.ts";

const iPhone = { platform: "ios", version: "26.1" };
const olderIPhone = { platform: "ios", version: "18.6" };

describe("keyboard offset", () => {
  test("is the header height under an opaque iPhone bar, which pushes the screen down", () => {
    expect(keyboardOffset({ device: olderIPhone, headerHeight: 98 })).toBe(98);
  });
});

describe("header overlap", () => {
  test("is the header height under the Liquid Glass bar, which lies over the top of the screen", () => {
    expect(headerOverlap({ device: iPhone, headerHeight: 98 })).toBe(98);
  });
});

describe("stack options", () => {
  test("keep the clock and the battery readable on the theme the app shows, not the phone's", () => {
    const styleOn = (dark: boolean) =>
      stackOptions({ headingFont: undefined, dark, colors: {}, device: iPhone }).statusBarStyle;
    expect([styleOn(true), styleOn(false)]).toEqual(["light", "dark"]);
  });
});
