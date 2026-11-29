import { fileURLToPath } from "node:url";
import { VerifyHelloServer } from "./server.ts";

const root = fileURLToPath(new URL("../../../.verify/hello-server", import.meta.url));
process.exitCode = await new VerifyHelloServer(root).run(process.argv.slice(2));
