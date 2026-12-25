import { checkPhoneRelease } from "../../../../tooling/checks/phone-release.ts";

checkPhoneRelease({
  mobile: new URL("../", import.meta.url),
  includes: [
    "client/src/features/medicines/adapters/http.ts",
    "mobile/src/integrations/notifications/expo.ts",
    "mobile/src/integrations/photo-picker/expo.ts",
    "mobile/src/integrations/share/expo.ts",
  ],
});
