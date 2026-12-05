import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifyDesktop } from "../../../tooling/verify/desktop.ts";
import { tastik } from "./tastik.ts";

process.exitCode = await runForApp("verify-desktop", { tastik }, (app, args, name) =>
  VerifyDesktop.cli(name, app, args),
);
