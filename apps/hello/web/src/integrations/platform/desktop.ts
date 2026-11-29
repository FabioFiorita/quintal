import type { Platform, PlatformBridge } from "./platform.ts";

declare global {
  interface Window {
    helloPlatform?: PlatformBridge;
  }
}

export const webPlatform: Platform = {};

export function createDesktopPlatform(bridge: PlatformBridge): Platform {
  return { exportGreetings: (greetings) => bridge.exportGreetings(greetings) };
}

export function browserPlatform(): Platform {
  const bridge = window.helloPlatform;
  return bridge ? createDesktopPlatform(bridge) : webPlatform;
}
