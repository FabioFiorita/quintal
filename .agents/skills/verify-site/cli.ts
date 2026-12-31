import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifySite } from "../../../tooling/verify/site.ts";
import { capshug } from "./capshug.ts";
import { porcelain } from "./porcelain.ts";
import { tastik } from "./tastik.ts";

export const apps = { tastik, capshug, porcelain };

if (import.meta.main) {
  process.exitCode = await runForApp("verify-site", apps, (app, args, name) =>
    new VerifySite(name, app).run(args),
  );
}
