import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifyServer } from "../../../tooling/verify/server.ts";
import { capshug } from "./capshug.ts";
import { porcelain } from "./porcelain.ts";
import { tastik } from "./tastik.ts";

export const apps = { tastik, capshug, porcelain };

if (import.meta.main) {
  process.exitCode = await runForApp("verify-server", apps, (app, args, name) =>
    new VerifyServer(name, app).run(args),
  );
}
