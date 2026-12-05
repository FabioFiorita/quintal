import { fileURLToPath } from "node:url";
import { VerifyPhone } from "../../../tooling/verify/phone.ts";

const mobile = new URL("../../../apps/capshug/mobile/", import.meta.url);

if (import.meta.main) {
  process.exitCode = await new VerifyPhone({
    name: "Capshug",
    mobileDirectory: fileURLToPath(mobile),
    packageName: "com.fabiofiorita.capshug.dev",
    scheme: "capshug-dev",
    serialVariable: "CAPSHUG_MOBILE_SERIAL",
    features: new URL("features.ts", mobile),
    logs: {
      analytics: "CAPSHUG_ANALYTICS ",
      errors: "CAPSHUG_ERROR ",
      reviewPrompts: "CAPSHUG_REVIEW_REQUESTED ",
    },
  }).run(process.argv.slice(2));
}
