export const products = ["tastik", "capshug", "porcelain"] as const;
export type Product = (typeof products)[number];
export const macApps = ["tastik", "porcelain"] as const;
export type MacApp = (typeof macApps)[number];
export const environments = ["preview", "production"] as const;
export type Environment = (typeof environments)[number];
