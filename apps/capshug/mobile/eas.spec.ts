import { appleAppIds, appSchemes } from "@capshug/contracts";
import { twoPhoneAppsTests } from "../../../tooling/checks/phone-config-testing.ts";

twoPhoneAppsTests({
  app: "capshug",
  mobile: new URL("./", import.meta.url),
  production: {
    name: "Capshug",
    appGroup: "group.com.fabiofiorita.meumedicamento",
  },
  preview: {
    name: "Capshug Preview",
    appGroup: "group.com.fabiofiorita.capshug.preview",
  },
  schemes: appSchemes,
  appleAppIds,
});
