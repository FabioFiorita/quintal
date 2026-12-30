import { join } from "node:path";
import { buildDesktop, buildPages } from "../scripts/build.ts";
import { testSetup } from "./launch.ts";

export default testSetup(async (directory) => {
  await Promise.all([buildDesktop(directory), buildPages(join(directory, "../pages"))]);
});
