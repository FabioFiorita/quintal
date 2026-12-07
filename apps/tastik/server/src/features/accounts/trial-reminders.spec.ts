import { testDatabase } from "@quintal/api/testing";
import { testTrialReminders } from "@quintal/subscriptions/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { tastikTrialEnding } from "./email.ts";

let database: Awaited<ReturnType<typeof testDatabase<D1Database>>>;

beforeAll(async () => {
  database = await testDatabase<D1Database>(new URL("../../../index.ts", import.meta.url).href);
});

afterAll(async () => {
  await database.dispose();
});

testTrialReminders("PAY-15: Tastik's reminder before the free week ends, run hourly", () => ({
  db: database.db,
  email: tastikTrialEnding("https://tastik.test"),
  step: 60 * 60 * 1000,
  clear: () => database.clear(),
}));

test("the email names the day the free week ends in the account's time zone, that the plan starts then, and where to manage it, in its language", () => {
  const email = tastikTrialEnding("https://tastik.test");
  const write = (store: "app_store" | "web", locale: "en" | "pt-BR") =>
    email.write({
      locale,
      timeZone: "America/Sao_Paulo",
      store,
      endsAt: "2026-12-10T17:30:00.000Z",
    });
  expect(email.stores).toEqual(["app_store", "web"]);
  expect(write("app_store", "en")).toMatchObject({
    subject: "Your Tastik free week ends on December 10",
    text: [
      "Your free week ends soon",
      "Your free week of Tastik ends on December 10, and your plan starts then. You can manage your subscription in Settings on your iPhone or iPad: tap your name, then Subscriptions.",
      "Open Subscriptions:\nhttps://apps.apple.com/account/subscriptions",
      "If you'd like to keep Tastik, there's nothing to do.",
      "— Tastik",
    ].join("\n\n"),
  });
  expect(write("app_store", "pt-BR")).toMatchObject({
    subject: "Sua semana grátis do Tastik termina em 10 de dezembro",
    text: [
      "Sua semana grátis está acabando",
      "Sua semana grátis do Tastik termina em 10 de dezembro, e seu plano começa nesse dia. Você gerencia sua assinatura nos Ajustes do iPhone ou iPad: toque no seu nome e depois em Assinaturas.",
      "Abrir Assinaturas:\nhttps://apps.apple.com/account/subscriptions",
      "Se quiser continuar com o Tastik, não precisa fazer nada.",
      "— Tastik",
    ].join("\n\n"),
  });
  expect(write("web", "en").text).toContain(
    "Your free week of Tastik ends on December 10, and your plan starts then. You can manage your subscription from Account in Tastik.\n\nOpen Account:\nhttps://tastik.test/app/account",
  );
  expect(write("web", "pt-BR").text).toContain(
    "Sua semana grátis do Tastik termina em 10 de dezembro, e seu plano começa nesse dia. Você gerencia sua assinatura em Conta, no Tastik.\n\nAbrir Conta:\nhttps://tastik.test/app/account",
  );
  expect(write("app_store", "en").html).not.toMatch(/<img|utm_|track/i);
  expect(write("app_store", "pt-BR").html).toContain("Seu plano começa em 10 de dezembro.");
});
