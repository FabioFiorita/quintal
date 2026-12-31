import type { WindowFacts } from "../contracts/window-facts.ts";

interface TitleBar {
  readonly titleBar: WindowFacts["titleBar"];
  readonly options: Pick<
    Electron.BrowserWindowConstructorOptions,
    "titleBarStyle" | "trafficLightPosition"
  >;
}

export function titleBarFor(platform: NodeJS.Platform): TitleBar {
  if (platform !== "darwin") return { titleBar: "system", options: {} };
  return {
    titleBar: "inset",
    options: { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 16, y: 20 } },
  };
}
