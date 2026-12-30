import { fileURLToPath } from "node:url";
import type { PhoneApp } from "../../../tooling/verify/phone.ts";

const mobile = new URL("../../../apps/porcelain/mobile/", import.meta.url);

export const porcelain: PhoneApp = {
  name: "Porcelain",
  mobileDirectory: fileURLToPath(mobile),
  packageName: "com.fabiofiorita.porcelain",
  scheme: "porcelain",
  features: new URL("features.ts", mobile),
  logs: {},
  server: {
    script: new URL("./porcelain-world.ts", import.meta.url),
    appPort: 4940,
    options: ["--account", "--two"],
    ports: [4941, 4942, 4943],
  },
  environment: { EXPO_PUBLIC_PORCELAIN_ACCOUNT: "http://localhost:4941" },
};
