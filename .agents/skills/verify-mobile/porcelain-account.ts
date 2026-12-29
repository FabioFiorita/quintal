import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { person, startAway } from "../../../apps/porcelain/server/testing-away.ts";
import { startWorld } from "../../../apps/porcelain/web/testing/world.ts";

const { values } = parseArgs({ options: { two: { type: "boolean" } } });
const folder = mkdtempSync(join(tmpdir(), "porcelain-world-"));
process.once("exit", () => rmSync(folder, { recursive: true, force: true }));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => process.exit());

const away = await startAway({
  folder,
  pages: async () => new Response("The phone needs no pages.", { status: 404 }),
  port: 4941,
  devicePorts: [4942, 4943],
});
process.env.PORCELAIN_ACCOUNT_URL = away.origin;
const { tunnels } = away;
const studio = await away.link(await startWorld({ folder, port: "4940", tunnels }));
if (values.two) {
  const second = join(folder, "second");
  mkdirSync(second);
  await away.link(
    await startWorld({ folder: second, port: "0", tunnels, name: "Kitchen laptop", fresh: true }),
  );
}
process.on("SIGUSR1", () => studio.turn("off"));
process.on("SIGUSR2", () => {
  studio.turn("on");
  void away.endVisits();
});
console.log(
  `Sign in as ${person.email} with "${person.password}". This is process ${process.pid}.`,
);
