import { translator, type TranslationKey } from "@capshug/i18n";
import { legalWriter, termsOfUse } from "@capshug/i18n/legal";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import TermsRoute from "../../app/account/terms.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

describe("Capshug's terms of use", () => {
  const { show } = useTestScreen();
  const t = translator("en");

  test("SET-6: opens the Privacy Policy", async () => {
    await show(<TermsRoute />);
    await page.getByRole("link", { name: t("privacy.title") }).click();
    expect(routerNavigations()).toEqual(["/account/privacy"]);
  });

  const titleOf = (title: TranslationKey) => legalWriter({ email: "" })(t, title);

  test("SET-6: shows every section the website shows", async () => {
    await show(<TermsRoute />);
    for (const { title } of termsOfUse.sections) {
      await expect.element(page.getByRole("heading", { name: titleOf(title) })).toBeVisible();
    }
  });
});
