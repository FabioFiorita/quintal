import { checkMacRelease } from "../../../../tooling/release/desktop-package.ts";
import { porcelainDesktop } from "../project.ts";

await checkMacRelease(porcelainDesktop);
