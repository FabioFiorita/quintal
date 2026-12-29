/**
 * The products the release tooling releases and the environments a server deploys to. The release
 * workflow's plan job runs plan.ts without installing packages, so this file imports nothing.
 */

export const products = ["tastik", "capshug"] as const;
export type Product = (typeof products)[number];
/** The products with a phone app that Expo builds and signs. */
export const phoneApps = [...products, "porcelain"] as const;
export type PhoneApp = (typeof phoneApps)[number];
/** The products with a signed Mac app. */
export const macApps = ["tastik", "porcelain"] as const;
export type MacApp = (typeof macApps)[number];
/** Porcelain has a server and nothing in a store yet, so only its server deploys from here. */
export const servers = [...products, "porcelain"] as const;
export type Server = (typeof servers)[number];
export const environments = ["development", "production"] as const;
export type Environment = (typeof environments)[number];
