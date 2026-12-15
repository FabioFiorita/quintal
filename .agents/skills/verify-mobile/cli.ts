import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { reservePort } from "../../../tooling/verify/verify-cli.ts";
import { openArguments, VerifyPhone } from "../../../tooling/verify/phone.ts";
import { capshug } from "./capshug.ts";
import { tastik } from "./tastik.ts";

export const apps = { tastik, capshug };

if (import.meta.main) {
  process.exitCode = await runForApp("verify-mobile", apps, async (app, args) => {
    if (args[0] === "remote-launch") {
      const { port, release } = await reservePort();
      await release();
      console.log(JSON.stringify({ port, open: openArguments(app, port) }));
      return 0;
    }
    return new VerifyPhone(app).run(args);
  });
}
