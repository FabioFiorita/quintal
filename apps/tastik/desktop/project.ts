import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import type { DesktopProject } from "../../../tooling/release/desktop-build.ts";
import { identity } from "./src/identity.ts";

export const tastikDesktop: DesktopProject = {
  ...identity,
  directory: import.meta.dirname,
  appId: "com.fabiofiorita.tastik",
  description: "Lists that tick, count, add up and move along.",
  category: { mac: "public.app-category.productivity", linux: "Utility" },
  version: appVersion.version,
  servers: {
    development: "https://dev.tastik.fabiofiorita.com",
    production: "https://tastik.fabiofiorita.com",
  },
};
