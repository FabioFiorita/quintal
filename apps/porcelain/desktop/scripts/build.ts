import { join } from "node:path";
import { buildDesktop } from "../../../../tooling/release/desktop-build.ts";
import { porcelainDesktop } from "../project.ts";

await buildDesktop(porcelainDesktop, join(porcelainDesktop.directory, "dist/app"), "development");
