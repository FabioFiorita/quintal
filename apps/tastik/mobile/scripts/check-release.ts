import { checkPhoneRelease } from "../../../../tooling/checks/phone-release.ts";
import config from "../app.config.ts";

checkPhoneRelease({
  mobile: new URL("../", import.meta.url),
  config,
  includes: ["client/src/features/lists/adapters/http.ts"],
});
