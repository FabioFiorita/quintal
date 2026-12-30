import { checkPhoneRelease } from "../../../../tooling/checks/phone-release.ts";

checkPhoneRelease({
  mobile: new URL("../", import.meta.url),
  includes: ["mobile/src/porcelain.ts"],
});
