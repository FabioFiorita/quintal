/**
 * The products the release tooling releases and the environments a server deploys to. The release
 * workflow's plan job runs plan.ts without installing packages, so this file imports nothing.
 */

export const products = ["tastik", "capshug"] as const;
export type Product = (typeof products)[number];
export const environments = ["development", "production"] as const;
export type Environment = (typeof environments)[number];
