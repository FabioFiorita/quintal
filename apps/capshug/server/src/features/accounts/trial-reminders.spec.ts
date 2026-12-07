import { testDatabase } from "@quintal/api/testing";
import { testTrialReminders } from "@quintal/subscriptions/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { capshugTrialEnding } from "./email.ts";

let database: Awaited<ReturnType<typeof testDatabase<D1Database>>>;

beforeAll(async () => {
  database = await testDatabase<D1Database>(new URL("../../../index.ts", import.meta.url).href);
});

afterAll(async () => {
  await database.dispose();
});

testTrialReminders(
  "SUB-13: Capshug's reminder before the free week ends, run every minute",
  () => ({
    db: database.db,
    email: capshugTrialEnding(),
    step: 60 * 1000,
    clear: () => database.clear(),
  }),
);

test("the email names the day the free week ends in the account's time zone, and to cancel at least 24 hours before, in its language", () => {
  const email = capshugTrialEnding();
  const write = (store: "app_store" | "web", locale: "en" | "pt-BR") =>
    email.write({
      locale,
      timeZone: "America/Sao_Paulo",
      store,
      endsAt: "2026-12-10T17:30:00.000Z",
    });
  expect(email.stores).toEqual(["app_store"]);
  expect(write("app_store", "en")).toMatchObject({
    subject: "Your Capshug free week ends on December 10",
    text: [
      "Your free week ends soon",
      "Your free week of Capshug ends on December 10. If Capshug isn't for you, cancel at least 24 hours before and you won't be charged. You subscribed on an iPhone or iPad, so you cancel there: open Settings, tap your name, then Subscriptions.",
      "Open Subscriptions:\nhttps://apps.apple.com/account/subscriptions",
      "If you'd like to keep Capshug, there's nothing to do.",
      "— Capshug",
    ].join("\n\n"),
  });
  expect(write("app_store", "pt-BR")).toMatchObject({
    subject: "Sua semana grátis do Capshug termina em 10 de dezembro",
    text: [
      "Sua semana grátis está acabando",
      "Sua semana grátis do Capshug termina em 10 de dezembro. Se o Capshug não for para você, cancele pelo menos 24 horas antes e nada será cobrado. Você assinou pelo iPhone ou iPad, então o cancelamento é por lá: abra os Ajustes, toque no seu nome e depois em Assinaturas.",
      "Abrir Assinaturas:\nhttps://apps.apple.com/account/subscriptions",
      "Se quiser continuar com o Capshug, não precisa fazer nada.",
      "— Capshug",
    ].join("\n\n"),
  });
  expect(write("app_store", "en").html).not.toMatch(/<img|utm_|track/i);
  for (const locale of ["en", "pt-BR"] as const) {
    const { html, text } = write("app_store", locale);
    expect(
      `${html}\n${text}`,
      "The email gives the end as a date and the deadline as 24 hours before it, never a clock time",
    ).not.toMatch(/\d:\d\d|\b(?:GMT|UTC|BRT|AM|PM)\b/);
  }
});
