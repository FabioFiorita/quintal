import { fileURLToPath } from "node:url";
import type { PhoneApp } from "../../../tooling/verify/phone.ts";

const mobile = new URL("../../../apps/tastik/mobile/", import.meta.url);

export const tastik: PhoneApp = {
  name: "Tastik",
  mobileDirectory: fileURLToPath(mobile),
  packageName: "com.fabiofiorita.Tastik",
  scheme: "tastik",
  serialVariable: "TASTIK_MOBILE_SERIAL",
  features: new URL("features.ts", mobile),
  logs: {
    analytics: "TASTIK_ANALYTICS ",
    errors: "TASTIK_ERROR ",
    haptics: "TASTIK_HAPTICS ",
    reviewPrompts: "TASTIK_REVIEW_REQUESTED ",
  },
};
