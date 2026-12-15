import { expect, test } from "vitest";
import { needsMobileEvidence } from "./mobile-evidence.ts";

const app = "apps/tastik/mobile/src/features/onboarding/screen.tsx";
const shared = "packages/import/src/mobile/welcome-back.tsx";
const link = "https://github.com/user-attachments/assets/01234567-89ab-cdef-0123-456789abcdef";

test("browser results and instructions cannot replace device evidence", () => {
  expect(needsMobileEvidence([app], "Native iOS/Android visual render not yet captured")).toBe(
    true,
  );
  expect(needsMobileEvidence([shared], "<!-- Verified on Android " + link + " -->")).toBe(true);
  expect(needsMobileEvidence([shared], "Verified on Android")).toBe(true);
});

test.each(["Android", "iOS"])(
  "one device result suffices for a shared screen on %s",
  (platform) => {
    expect(
      needsMobileEvidence(
        [app, shared],
        "## Testing\n- Verified on " + platform + " — showed the welcome screen " + link,
      ),
    ).toBe(false);
  },
);

test("web and test edits do not require a device", () => {
  expect(
    needsMobileEvidence(
      ["apps/tastik/web/src/home.tsx", "packages/import/src/mobile/welcome-back.spec.tsx"],
      "",
    ),
  ).toBe(false);
});
