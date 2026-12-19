import { translator, type TranslationKey } from "@capshug/i18n";
import { legalWriter, termsOfUse } from "@capshug/i18n/legal";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import TermsRoute from "../../app/account/terms.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const mentions = {
  en: {
    advice: "doesn't give medical advice",
    reminders: "A reminder can arrive late or not at all",
    tracking: "you can track up to two for free",
    pro: "Restore purchases",
    window: "dose reminders stop 30 days after your subscription ends",
    renewal: "It renews automatically",
    law: "the laws of Brazil",
    contact: "support@capshug.fabiofiorita.com",
  },
  "pt-BR": {
    advice: "não dá orientação médica",
    reminders: "Um lembrete pode atrasar ou não chegar",
    tracking: "pode acompanhar até dois de graça",
    pro: "Restaurar compras",
    window: "os lembretes de dose param 30 dias após o fim da assinatura",
    renewal: "A renovação é automática",
    law: "as leis do Brasil",
    contact: "support@capshug.fabiofiorita.com",
  },
} as const;

describe.each(["en", "pt-BR"] as const)("Capshug's terms of use (%s)", (locale) => {
  const { show } = useTestScreen();
  const t = translator(locale);

  test("SET-6: says Capshug isn't medical advice, how subscriptions work and who to write to", async () => {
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

  const titleOf = (title: TranslationKey) => legalWriter({ email: "" })(t, title);

  test("SET-6: shows every section the website shows", async () => {
    await show(<TermsRoute />, { locale });
    for (const { title } of termsOfUse.sections) {
      await expect.element(page.getByRole("heading", { name: titleOf(title) })).toBeVisible();
    }
  });
});
