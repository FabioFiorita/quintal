import { checkPhoneRelease } from "../../../../tooling/checks/phone-release.ts";

checkPhoneRelease({
  mobile: new URL("../", import.meta.url),
  includes: ["client/src/adapters/http.ts"],
});
