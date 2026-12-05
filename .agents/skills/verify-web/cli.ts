import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifyWeb } from "../../../tooling/verify/web.ts";
import { tastik } from "./tastik.ts";

process.exitCode = await runForApp("verify-web", { tastik }, (app, args, name) =>
  VerifyWeb.cli(name, app, args),
);
