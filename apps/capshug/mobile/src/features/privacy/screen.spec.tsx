import { translator, type TranslationKey } from "@capshug/i18n";
import { legalWriter, privacyPolicy } from "@capshug/i18n/legal";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import PrivacyRoute from "../../app/account/privacy.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const mentions = {
  en: {
    tracking: "check whether your account qualifies for free tracking",
    server: "stored on Capshug's server at capshug.fabiofiorita.com",
    choice: "turn off AI features in Settings",
    provider: "sends that photo or text to Anthropic",
    retention: "it can keep that content for up to 2 years",
    photos: "Capshug discards the photo after reading it",
    analytics: "through PostHog",
    noHealthData: "never carry medicine names, amounts",
    lgpd: "LGPD",
    deletion: "choose Delete account in Settings, under Sign-in and security",
    contact: "support@capshug.fabiofiorita.com",
    signIn: "a sign-in record with its IP address",
    agreement: "You agree to this when you create your account",
    copies: "copies of the database for up to 30 days",
    place: "The database is in North America",
  },
  "pt-BR": {
    tracking: "verificar se sua conta tem direito ao acompanhamento gratuito",
    server: "ficam no servidor do Capshug, em capshug.fabiofiorita.com",
    choice: "desative Recursos de IA em Ajustes",
    provider: "envia essa foto ou texto para a Anthropic",
    retention: "ela pode guardar isso por até 2 anos",
    photos: "O Capshug descarta a foto após a leitura",
    analytics: "pelo PostHog",
    noHealthData: "nunca levam nomes de remédios, quantidades",
    lgpd: "LGPD",
    deletion: "escolha Apagar conta em Ajustes, em Acesso e segurança",
    contact: "support@capshug.fabiofiorita.com",
    signIn: "um registro de acesso com o endereço IP",
    agreement: "Você concorda com isso ao criar a conta",
    copies: "cópias automáticas do banco de dados por até 30 dias",
    place: "O banco de dados fica na América do Norte",
  },
} as const;

describe.each(["en", "pt-BR"] as const)("Capshug's privacy policy (%s)", (locale) => {
  const { show } = useTestScreen();
  const t = translator(locale);

  test("SET-6: describes the server, the AI provider and analytics, and how to delete everything", async () => {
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

  const titleOf = (title: TranslationKey) => legalWriter({ email: "", server: "" })(t, title);

  test("SET-6: shows every section the website shows, except the one about the website", async () => {
    await show(<PrivacyRoute />, { locale });
    for (const { title, websiteOnly } of privacyPolicy.sections) {
      const heading = page.getByRole("heading", { name: titleOf(title) });
      if (websiteOnly) expect(heading.elements()).toHaveLength(0);
      else await expect.element(heading).toBeVisible();
    }
    await expect.element(page.getByText(t("privacy.ai.provider"))).toBeVisible();
  });
});
