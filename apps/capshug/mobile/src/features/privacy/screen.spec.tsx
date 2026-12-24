import { translator } from "@capshug/i18n";
import { legalWriter, privacyPolicy, type LegalKey } from "@capshug/i18n/legal";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import PrivacyRoute from "../../app/account/privacy.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

describe("Capshug's privacy policy", () => {
  const { show } = useTestScreen();
  const t = translator("en");

  const titleOf = (title: LegalKey) => legalWriter({ email: "" })(t, title);

  test("SET-6: shows every section the website shows", async () => {
    await show(<PrivacyRoute />);
    for (const { title } of privacyPolicy.sections) {
      await expect.element(page.getByRole("heading", { name: titleOf(title) })).toBeVisible();
    }
  });
});
