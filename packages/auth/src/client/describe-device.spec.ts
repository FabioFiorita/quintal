import { describe, expect, test } from "vitest";
import { describeDevice } from "./describe-device.ts";
import { phoneUserAgent } from "./phone-user-agent.ts";

describe("what a signed-in device is called", () => {
  test.each([
    {
      userAgent: "Capshug (Pixel 8; Android 15)",
      device: { kind: "app", model: "Pixel 8", system: "Android 15", browser: null },
    },
    {
      userAgent: "Tastik (iPhone; iOS 18.2)",
      device: { kind: "app", model: "iPhone", system: "iOS 18.2", browser: null },
    },
    {
      userAgent: "okhttp/4.12.0",
      device: { kind: "app", model: null, system: "Android", browser: null },
    },
    {
      userAgent: "Capshug/1 CFNetwork/1568.200.51 Darwin/24.1.0",
      device: { kind: "app", model: null, system: "iOS", browser: null },
    },
    {
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      device: { kind: "browser", model: null, system: "macOS", browser: "Chrome" },
    },
    {
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      device: { kind: "browser", model: null, system: "Windows", browser: "Edge" },
    },
    {
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      device: { kind: "browser", model: null, system: "iPhone", browser: "Safari" },
    },
    {
      userAgent: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
      device: { kind: "browser", model: null, system: "Linux", browser: "Firefox" },
    },
    {
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Tastik/5.0.0 Chrome/130.0.0.0 Electron/33.2.0 Safari/537.36",
      device: { kind: "desktop", model: null, system: "macOS", browser: null },
    },
    { userAgent: "", device: { kind: "unknown", model: null, system: null, browser: null } },
    {
      userAgent: "curl/8.5.0",
      device: { kind: "unknown", model: null, system: null, browser: null },
    },
  ] as const)("$userAgent", ({ userAgent, device }) => {
    expect(describeDevice(userAgent)).toEqual(device);
  });
});

describe("a phone's own user agent", () => {
  test("names the model and system so Devices can show them", () => {
    const android = phoneUserAgent("Example", {
      OS: "android",
      constants: { Model: "Pixel 8", Release: 15 },
    });
    expect(describeDevice(android)).toMatchObject({
      kind: "app",
      model: "Pixel 8",
      system: "Android 15",
    });
    const ipad = phoneUserAgent("Example", {
      OS: "ios",
      isPad: true,
      constants: { osVersion: "18.2" },
    });
    expect(describeDevice(ipad)).toMatchObject({ kind: "app", model: "iPad", system: "iOS 18.2" });
    expect(phoneUserAgent("Example", { OS: "web" })).toBe("Example");
  });
});
