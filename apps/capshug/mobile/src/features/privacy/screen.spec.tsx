import { translator } from "@capshug/i18n";
import { legalWriter, privacyPolicy, type LegalKey } from "@capshug/i18n/legal";
import { Linking } from "react-native";
import { describe, expect, test, vi } from "vitest";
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

  test("SET-6: each company's name opens its own privacy page", async () => {
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await show(<PrivacyRoute />);
    for (const { name, url } of privacyPolicy.sections.flatMap(({ services = [] }) => services)) {
      await page.getByRole("link", { name, exact: true }).click();
      expect(openURL).toHaveBeenLastCalledWith(url);
    }
  });
});
