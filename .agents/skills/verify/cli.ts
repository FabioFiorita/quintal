import { runForApp } from "../../../tooling/verify/choose-app.ts";
import { VerifyDesktop } from "../../../tooling/verify/desktop.ts";
import { openArguments, VerifyPhone } from "../../../tooling/verify/phone.ts";
import { VerifyServer } from "../../../tooling/verify/server.ts";
import { VerifySite } from "../../../tooling/verify/site.ts";
import { reservePort } from "../../../tooling/verify/verify-cli.ts";
import { VerifyWeb } from "../../../tooling/verify/web.ts";
import * as desktop from "./desktop/apps.ts";
import * as mobile from "./mobile/apps.ts";
import * as server from "./server/apps.ts";
import * as site from "./site/apps.ts";
import * as web from "./web/apps.ts";

const surfaces: Readonly<Record<string, (args: string[]) => Promise<number>>> = {
  web: (args) =>
    runForApp("web", args, web, (app, rest, name) => new VerifyWeb(name, app).run(rest)),
  site: (args) =>
    runForApp("site", args, site, (app, rest, name) => new VerifySite(name, app).run(rest)),
  desktop: (args) =>
    runForApp("desktop", args, desktop, (app, rest, name) => VerifyDesktop.cli(name, app, rest)),
  mobile: (args) =>
    runForApp("mobile", args, mobile, async (app, rest) => {
      if (rest[0] !== "remote-launch") return VerifyPhone.cli(app, rest);
      const { port, release } = await reservePort();
      await release();
      console.log([port, ...openArguments(app, port)].join("\n"));
      return 0;
    }),
  server: (args) =>
    runForApp("server", args, server, (app, rest, name) => new VerifyServer(name, app).run(rest)),
};

const [surface = "", ...args] = process.argv.slice(2);
const run = Object.hasOwn(surfaces, surface) ? surfaces[surface] : undefined;
if (run) {
  process.exitCode = await run(args);
} else {
  console.error(
    `Name what to verify first: cli.ts <${Object.keys(surfaces).join("|")}> --app <product> <command>.`,
  );
  process.exitCode = 1;
}
