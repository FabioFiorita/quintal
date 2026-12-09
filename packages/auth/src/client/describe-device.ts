export interface DescribedDevice {
  kind: "app" | "desktop" | "browser" | "unknown";
  model: string | null;
  system: string | null;
  browser: string | null;
}

const appSet = /^[A-Za-z]+ \(([^;()]+); ([^;()]+)\)$/;

const systems: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/CrOS/, "ChromeOS"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Windows/, "Windows"],
  [/Linux/, "Linux"],
];

const browsers: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\//, "Edge"],
  [/OPR\//, "Opera"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const first = (patterns: [RegExp, string][], text: string) =>
  patterns.find(([pattern]) => pattern.test(text))?.[1] ?? null;

export function describeDevice(userAgent: string): DescribedDevice {
  const text = userAgent.trim();
  const app = appSet.exec(text);
  if (app) {
    return {
      kind: "app",
      model: app[1]?.trim() ?? null,
      system: app[2]?.trim() ?? null,
      browser: null,
    };
  }
  if (/^okhttp\//i.test(text))
    return { kind: "app", model: null, system: "Android", browser: null };
  if (/CFNetwork|Darwin\//.test(text) && !/Mozilla/.test(text)) {
    return { kind: "app", model: null, system: "iOS", browser: null };
  }
  const system = first(systems, text);
  if (/Electron\//.test(text)) return { kind: "desktop", model: null, system, browser: null };
  const browser = /Mozilla\//.test(text) ? first(browsers, text) : null;
  if (browser) return { kind: "browser", model: null, system, browser };
  return { kind: "unknown", model: null, system, browser: null };
}

export interface DeviceNameWords {
  browserOn: (browser: string, system: string) => string;
  desktop: string;
  unknown: string;
}

export function deviceName(userAgent: string, words: DeviceNameWords) {
  const { kind, model, system, browser } = describeDevice(userAgent);
  if (kind === "browser" && browser) return system ? words.browserOn(browser, system) : browser;
  if (kind === "desktop") return words.desktop;
  return model ?? system ?? words.unknown;
}

const phoneSystems = new Set(["iPhone", "iPad", "Android"]);

export function phoneAppReach(userAgent: string): "always" | "onTouch" | null {
  const { kind, system } = describeDevice(userAgent);
  if (kind === "desktop" || system === null) return null;
  if (phoneSystems.has(system)) return "always";
  if (system === "macOS") return "onTouch";
  return null;
}
