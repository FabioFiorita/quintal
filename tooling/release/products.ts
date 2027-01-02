export const products = ["tastik", "capshug", "porcelain"] as const;
export type Product = (typeof products)[number];
export const macApps = ["tastik", "porcelain"] as const;
export type MacApp = (typeof macApps)[number];
export const androidApps = ["porcelain"] as const;
export type PhonePlatform = "ios" | "android";

export const shipsOnAndroid = (app: Product) => androidApps.some((name) => name === app);

export function phonePlatform(app: Product, asked = "ios"): PhonePlatform {
  if (asked === "ios" || (asked === "android" && shipsOnAndroid(app))) return asked;
  throw new Error(
    `--platform is ios, or android for ${androidApps.join(" and ")}, which alone ships there.`,
  );
}

export const environments = ["preview", "production"] as const;
export type Environment = (typeof environments)[number];
