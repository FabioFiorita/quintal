export type PhonePlatform =
  | { OS: "android"; constants: { Model: string; Release: string | number } }
  | { OS: "ios"; isPad: boolean; constants: { osVersion: string } }
  | { OS: "web" | "windows" | "macos" | "native" };

const tidy = (text: string | number | undefined) =>
  text === undefined ? "" : String(text).replace(/[;()]/g, " ").trim();

export function phoneUserAgent(product: string, platform: PhonePlatform) {
  if (platform.OS === "android") {
    const model = tidy(platform.constants.Model) || "Android";
    return `${product} (${model}; Android ${tidy(platform.constants.Release)})`;
  }
  if (platform.OS === "ios") {
    const model = platform.isPad ? "iPad" : "iPhone";
    return `${product} (${model}; iOS ${tidy(platform.constants.osVersion)})`;
  }
  return product;
}
