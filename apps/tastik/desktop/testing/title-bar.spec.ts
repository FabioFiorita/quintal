import { expect, test } from "vitest";
import { titleBarFor } from "../src/title-bar.mjs";

test("draws the Mac window buttons over the app instead of a grey title bar", () => {
  expect(titleBarFor("darwin")).toEqual({
    titleBar: "inset",
    options: { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 16, y: 20 } },
  });
});

test("keeps the system title bar on Linux and Windows", () => {
  expect(titleBarFor("linux")).toEqual({ titleBar: "system", options: {} });
  expect(titleBarFor("win32")).toEqual({ titleBar: "system", options: {} });
});
