import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifySite } from "../../../tooling/verify/site.ts";
import { capshug } from "./capshug.ts";
import { tastik } from "./tastik.ts";

process.exitCode = await runForApp("verify-site", { capshug, tastik }, (app, args, name) =>
  new VerifySite(name, app).run(args),
);
