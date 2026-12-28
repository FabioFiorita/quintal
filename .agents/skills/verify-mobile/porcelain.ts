import { fileURLToPath } from "node:url";
import type { PhoneApp } from "../../../tooling/verify/phone.ts";

const mobile = new URL("../../../apps/porcelain/mobile/", import.meta.url);

export const porcelain: PhoneApp = {
  name: "Porcelain",
  mobileDirectory: fileURLToPath(mobile),
  packageName: "com.fabiofiorita.Porcelain",
  scheme: "porcelain",
  serialVariable: "PORCELAIN_MOBILE_SERIAL",
  features: new URL("features.ts", mobile),
  logs: {},
  serverPorts: [4940],
};
