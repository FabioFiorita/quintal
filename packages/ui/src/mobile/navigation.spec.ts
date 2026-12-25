import { describe, expect, test } from "vitest";
import { headerOverlap, keyboardOffset } from "./navigation.ts";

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
