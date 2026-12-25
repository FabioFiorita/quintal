import { checkPhoneRelease } from "../../../../tooling/checks/phone-release.ts";
import config from "../app.config.ts";

checkPhoneRelease({
  mobile: new URL("../", import.meta.url),
  config,
  includes: [
    "client/src/features/medicines/adapters/http.ts",
    "mobile/src/integrations/notifications/expo.ts",
    "mobile/src/integrations/photo-picker/expo.ts",
    "mobile/src/integrations/share/expo.ts",
  ],
});
