import { fileURLToPath } from "node:url";
import type { PhoneApp } from "../../../../tooling/verify/phone.ts";

const mobile = new URL("../../../../apps/porcelain/mobile/", import.meta.url);

export const porcelain: PhoneApp = {
  name: "Porcelain",
  mobileDirectory: fileURLToPath(mobile),
  packageName: "com.fabiofiorita.porcelain",
  scheme: "porcelain",
  features: new URL("features.ts", mobile),
  logs: {
    analytics: "PORCELAIN_ANALYTICS ",
    errors: "PORCELAIN_ERROR ",
    haptics: "PORCELAIN_HAPTICS ",
    reviewPrompts: "PORCELAIN_REVIEW_REQUESTED ",
  },
  server: {
    script: new URL("../../../../apps/porcelain/web/testing/serve.ts", import.meta.url),
    addressIn: "EXPO_PUBLIC_PORCELAIN_SERVER",
  },
};
