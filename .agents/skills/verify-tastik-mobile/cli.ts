import { fileURLToPath } from "node:url";
import { VerifyPhone } from "../../../tooling/verify/phone.ts";

const mobile = new URL("../../../apps/tastik/mobile/", import.meta.url);

if (import.meta.main) {
  process.exitCode = await new VerifyPhone({
    name: "Tastik",
    mobileDirectory: fileURLToPath(mobile),
    packageName: "com.fabiofiorita.tastik.dev",
    scheme: "tastik-dev",
    serialVariable: "TASTIK_MOBILE_SERIAL",
    features: new URL("features.ts", mobile),
    logs: {
      analytics: "TASTIK_ANALYTICS ",
      errors: "TASTIK_ERROR ",
      haptics: "TASTIK_HAPTICS ",
      reviewPrompts: "TASTIK_REVIEW_REQUESTED ",
    },
  }).run(process.argv.slice(2));
}
