import { fileURLToPath } from "node:url";
import type { PhoneApp } from "../../../tooling/verify/phone.ts";

const mobile = new URL("../../../apps/capshug/mobile/", import.meta.url);

export const capshug: PhoneApp = {
  name: "Capshug",
  mobileDirectory: fileURLToPath(mobile),
  packageName: "com.fabiofiorita.meuMedicamento",
  scheme: "capshug",
  serialVariable: "CAPSHUG_MOBILE_SERIAL",
  features: new URL("features.ts", mobile),
  logs: {
    analytics: "CAPSHUG_ANALYTICS ",
    errors: "CAPSHUG_ERROR ",
    reviewPrompts: "CAPSHUG_REVIEW_REQUESTED ",
  },
};
