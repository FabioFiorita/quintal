import { fileURLToPath } from "node:url";
import { features } from "../../../apps/capshug/mobile/features.ts";
import { VerifyPhone } from "../../../tooling/verify/phone.ts";

if (import.meta.main) {
  process.exitCode = await new VerifyPhone({
    name: "Capshug",
    mobileDirectory: fileURLToPath(new URL("../../../apps/capshug/mobile/", import.meta.url)),
    packageName: "com.fabiofiorita.capshug.dev",
    scheme: "capshug-dev",
    serialVariable: "CAPSHUG_MOBILE_SERIAL",
    features,
    logs: { analytics: "CAPSHUG_ANALYTICS ", errors: "CAPSHUG_ERROR " },
  }).run(process.argv.slice(2));
}
