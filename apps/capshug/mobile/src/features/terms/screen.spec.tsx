import { translator, type TranslationKey } from "@capshug/i18n";
import { legalWriter, termsOfUse } from "@capshug/i18n/legal";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import TermsRoute from "../../app/account/terms.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const mentions = {
  en: {
    tracking: "Paused medicines count",
    advice: "Capshug doesn't give medical advice",
    reminders: "A reminder can arrive late or not at all",
    pro: "Restore purchases",
    store: "The App Store sets the final price",
    law: "the laws of Brazil",
    server: "what Capshug keeps on its server",
    ai: "what it sends to its AI provider",
    analytics: "what its analytics record",
    contact: "support@capshug.fabiofiorita.com",
  },
  "pt-BR": {
    tracking: "Remédios pausados entram na conta",
    advice: "O Capshug não dá orientação médica",
    reminders: "Um lembrete pode atrasar ou não chegar",
    pro: "Restaurar compras",
    store: "A App Store define o preço final",
    law: "as leis do Brasil",
    server: "o que o Capshug guarda no servidor",
    ai: "o que envia ao provedor de IA",
    analytics: "o que as estatísticas de uso registram",
    contact: "support@capshug.fabiofiorita.com",
  },
} as const;

describe.each(["en", "pt-BR"] as const)("Capshug's terms of use (%s)", (locale) => {
  const { show } = useTestScreen();
  const t = translator(locale);

  test("SET-6: says Capshug isn't medical advice, points to the server, AI provider and analytics in the policy, and who to write to", async () => {
    await show(<TermsRoute />, { locale });
    await expect
      .element(page.getByRole("heading", { name: t("terms.medical.title") }))
      .toBeVisible();
    for (const words of Object.values(mentions[locale])) {
      await expect.element(page.getByText(words, { exact: false }).first()).toBeVisible();
    }
  });

  test("SET-6: opens the Privacy Policy", async () => {
    await show(<TermsRoute />, { locale });
    await page.getByRole("link", { name: t("privacy.title") }).click();
    expect(routerNavigations()).toEqual(["/account/privacy"]);
  });

  const titleOf = (title: TranslationKey) => legalWriter({ email: "", server: "" })(t, title);

  test("SET-6: shows every section the website shows, except the one about the website", async () => {
    await show(<TermsRoute />, { locale });
    for (const { title, websiteOnly } of termsOfUse.sections) {
      const heading = page.getByRole("heading", { name: titleOf(title) });
      if (websiteOnly) expect(heading.elements()).toHaveLength(0);
      else await expect.element(heading).toBeVisible();
    }
  });
});
