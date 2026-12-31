import { packageDesktop } from "../../../../tooling/release/desktop-package.ts";
import { porcelainDesktop } from "../project.ts";

await packageDesktop(porcelainDesktop);
