import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifyDesktop } from "../../../tooling/verify/desktop.ts";
import { porcelain } from "./porcelain.ts";
import { tastik } from "./tastik.ts";

export const apps = { porcelain, tastik };

if (import.meta.main) {
  process.exitCode = await runForApp("verify-desktop", apps, (app, args, name) =>
    VerifyDesktop.cli(name, app, args),
  );
}
