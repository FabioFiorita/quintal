export const titleBarArgument = "--tastik-title-bar=";

/**
 * @param {NodeJS.Platform} platform
 * @returns {{ titleBar: "inset" | "system", options: Pick<Electron.BrowserWindowConstructorOptions, "titleBarStyle" | "trafficLightPosition"> }}
 */
export function titleBarFor(platform) {
  if (platform !== "darwin") return { titleBar: "system", options: {} };
  return {
    titleBar: "inset",
    options: { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 16, y: 20 } },
  };
}
