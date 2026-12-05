import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifyPhone } from "../../../tooling/verify/phone.ts";
import { capshug } from "./capshug.ts";
import { tastik } from "./tastik.ts";

process.exitCode = await runForApp("verify-mobile", { tastik, capshug }, (app, args) =>
  new VerifyPhone(app).run(args),
);
