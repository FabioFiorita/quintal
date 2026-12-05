import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifySite } from "../../../tooling/verify/site.ts";
import { tastik } from "./tastik.ts";

process.exitCode = await runForApp("verify-site", { tastik }, (app, args, name) =>
  new VerifySite(name, app).run(args),
);
