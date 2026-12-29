import { buildDesktop } from "../scripts/build.ts";
import { testSetup } from "./launch.ts";

export default testSetup((directory) => buildDesktop(directory, "local"));
