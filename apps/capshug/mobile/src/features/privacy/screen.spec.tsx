import { translator, type TranslationKey } from "@capshug/i18n";
import { legalWriter, privacyPolicy } from "@capshug/i18n/legal";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import PrivacyRoute from "../../app/account/privacy.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

describe("Capshug's privacy policy", () => {
  const { show } = useTestScreen();
  const t = translator("en");

  const titleOf = (title: TranslationKey) => legalWriter({ email: "" })(t, title);

  test("SET-6: shows every section the website shows, except the one about the website", async () => {
    await show(<PrivacyRoute />);
    for (const { title, websiteOnly } of privacyPolicy.sections) {
      const heading = page.getByRole("heading", { name: titleOf(title) });
      if (websiteOnly) expect(heading.elements()).toHaveLength(0);
      else await expect.element(heading).toBeVisible();
    }
  });
});
