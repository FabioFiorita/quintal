import { expect, test } from "vitest";
import { gatekeeperProblem, signatureProblem, windowOpened } from "../scripts/check-release.ts";

const signedByTastik = `Executable=/Volumes/Tastik/Tastik.app/Contents/MacOS/Tastik
Identifier=com.fabiofiorita.tastik
Authority=Developer ID Application: Fabio Luiz Fiorita Pontes (9QH8M89WF9)
Authority=Developer ID Certification Authority
Authority=Apple Root CA
TeamIdentifier=9QH8M89WF9`;

test("accepts only an app signed with Tastik's Developer ID", () => {
  expect(signatureProblem(signedByTastik)).toBeUndefined();
  expect(signatureProblem("Signature=adhoc\nTeamIdentifier=not set")).toMatch(/9QH8M89WF9/);
  expect(signatureProblem(signedByTastik.replaceAll("9QH8M89WF9", "AAAAAAAAAA"))).toMatch(
    /won't open it/,
  );
});

test("accepts only what Gatekeeper calls notarized Developer ID software", () => {
  expect(gatekeeperProblem("Tastik.app: accepted\nsource=Notarized Developer ID")).toBeUndefined();
  expect(gatekeeperProblem("Tastik.app: accepted\nsource=Developer ID")).toMatch(/notarized/);
  expect(gatekeeperProblem("Tastik.app: rejected\nsource=Unnotarized Developer ID")).toMatch(
    /won't open/,
  );
});

test("counts the window as open only when it loaded the app's own address", () => {
  expect(windowOpened([{ type: "page", url: "tastik://app/sign-in" }])).toBe(true);
  expect(windowOpened([{ type: "page", url: "about:blank" }])).toBe(false);
  expect(windowOpened([{ type: "service_worker", url: "tastik://app/sw.js" }])).toBe(false);
  expect(windowOpened([])).toBe(false);
});
