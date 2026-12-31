import { join } from "node:path";
import { buildDesktop } from "../../../../tooling/release/desktop-build.ts";
import { tastikDesktop } from "../project.ts";

await buildDesktop(tastikDesktop, join(tastikDesktop.directory, "dist/app"), "development");
