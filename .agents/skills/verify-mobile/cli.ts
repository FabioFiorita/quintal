import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifyPhone } from "../../../tooling/verify/phone.ts";
import { capshug } from "./capshug.ts";
import { tastik } from "./tastik.ts";

export const apps = { tastik, capshug };

if (import.meta.main) {
  process.exitCode = await runForApp("verify-mobile", apps, (app, args) =>
    new VerifyPhone(app).run(args),
  );
}
