import { accountServer } from "@porcelain/contracts";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import type { DesktopProject } from "../../../tooling/release/desktop-build.ts";
import { identity } from "./src/identity.ts";

export const porcelainDesktop: DesktopProject = {
  ...identity,
  directory: import.meta.dirname,
  appId: "com.fabiofiorita.porcelain.v2",
  description: "Review what your agents changed, claim by claim.",
  category: { mac: "public.app-category.developer-tools", linux: "Development" },
  version: appVersion.version,
  servers: { development: accountServer },
  programs: ["cli", "daemon"],
};
