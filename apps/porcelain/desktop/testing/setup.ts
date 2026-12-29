import { join } from "node:path";
import { buildAccountPages, buildDesktop } from "../scripts/build.ts";
import { testSetup } from "./launch.ts";

export default testSetup(async (directory) => {
  await buildDesktop(directory);
  await buildAccountPages(join(directory, "../account"));
});
