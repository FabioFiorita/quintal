import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifyWeb } from "../../../tooling/verify/web.ts";
import { porcelain } from "./porcelain.ts";
import { tastik } from "./tastik.ts";

export const apps = { porcelain, tastik };

if (import.meta.main) {
  process.exitCode = await runForApp("verify-web", apps, (app, args, name) =>
    new VerifyWeb(name, app).run(args),
  );
}
