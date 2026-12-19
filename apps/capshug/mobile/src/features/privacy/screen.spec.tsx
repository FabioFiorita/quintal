import { translator, type TranslationKey } from "@capshug/i18n";
import { legalWriter, privacyPolicy } from "@capshug/i18n/legal";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import PrivacyRoute from "../../app/account/privacy.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const mentions = {
  en: {
    intro: "no ads, and your data is never sold",
    stored: "medicines, schedules, dose history and refills",
    agreement: "You agree to this use when you create your account",
    lgpd: "LGPD",
    permission: "Capshug asks before it first uses them",
    service: "a third-party AI service",
    choice: "turn AI features off in Settings",
    photos: "Capshug discards the photo after reading it",
    noHealthData: "never include medicine names",
    deletion: "choose Delete account in Settings, under Sign-in and security",
    cancel: "until you cancel it in Apple's subscription settings",
    contact: "support@capshug.fabiofiorita.com",
  },
  "pt-BR": {
    intro: "Não tem anúncios, e seus dados nunca são vendidos",
    stored: "seus remédios, horários, histórico de doses e reposições",
    agreement: "Você concorda com esse uso ao criar a conta",
    lgpd: "LGPD",
    permission: "o Capshug pede sua permissão antes do primeiro uso",
    service: "um serviço de IA de terceiros",
    choice: "desativar Recursos de IA em Ajustes",
    photos: "O Capshug descarta a foto após a leitura",
    noHealthData: "nunca incluem nomes de remédios",
    deletion: "escolha Apagar conta em Ajustes, em Acesso e segurança",
    cancel: "até você cancelar nos ajustes de assinaturas da Apple",
    contact: "support@capshug.fabiofiorita.com",
  },
} as const;

describe.each(["en", "pt-BR"] as const)("Capshug's privacy policy (%s)", (locale) => {
  const { show } = useTestScreen();
  const t = translator(locale);

  test("SET-6: describes what is kept, the AI service and analytics, and how to delete everything", async () => {
    await show(<PrivacyRoute />, { locale });
    for (const heading of [
      t("privacy.server.title"),
      t("privacy.ai.title"),
      t("privacy.analytics.title"),
      t("privacy.rights.title"),
    ]) {
      await expect.element(page.getByRole("heading", { name: heading })).toBeVisible();
    }
    for (const words of Object.values(mentions[locale])) {
      await expect.element(page.getByText(words, { exact: false }).first()).toBeVisible();
    }
  });

  const titleOf = (title: TranslationKey) => legalWriter({ email: "" })(t, title);

  test("SET-6: shows every section the website shows, except the one about the website", async () => {
    await show(<PrivacyRoute />, { locale });
    for (const { title, websiteOnly } of privacyPolicy.sections) {
      const heading = page.getByRole("heading", { name: titleOf(title) });
      if (websiteOnly) expect(heading.elements()).toHaveLength(0);
      else await expect.element(heading).toBeVisible();
    }
  });
});
