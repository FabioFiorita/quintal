import type { CreateMedicine } from "@capshug/contracts";
import type { PlanPeriod } from "@quintal/subscriptions/contracts";
import { describe, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import { daily, rejectsWith } from "../../medicines/adapters/testing.ts";

export interface SuitePlan {
  plan: PlanPeriod;
  trial?: boolean;
}

export interface SubscriptionSetup {
  client: CapshugClient;
  subscribe: (plan?: SuitePlan) => void | Promise<void>;
  lapse: () => void | Promise<void>;
}

const today = "2026-12-04";
const missing = "00000000-0000-4000-8000-999999999999";

function losartana(client: CapshugClient): CreateMedicine {
  return {
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 30,
    schedules: [daily(client.newId(), ["08:00", "20:00"])],
  };
}

export function testCapshugSubscription(
  name: string,
  signedInWithoutSubscription: () => Promise<SubscriptionSetup>,
) {
  describe(name, () => {
    test("SUB-1: an account without a subscription reads its medicines but can't add one", async () => {
      const { client } = await signedInWithoutSubscription();
      expect(await client.subscription()).toEqual({ active: false, expiresAt: null });
      expect(await client.listMedicines()).toEqual([]);
      expect((await client.day(today)).groups).toEqual([]);
      await rejectsWith(client.createMedicine(losartana(client)), 402, "subscription_required");
      await rejectsWith(
        client.draftMedicines({ text: "Losartana 50 mg às 8h" }),
        402,
        "subscription_required",
      );
    });

    test("SUB-12: telling the server the app opened works without a subscription, and asks for a sign-in", async () => {
      const { client } = await signedInWithoutSubscription();
      await client.recordOpened({ language: "pt-BR" });
      await rejectsWith(client.recordOpened({ language: "fr" as "en" }), 400, "invalid_input");
      await client.signOut();
      await rejectsWith(client.recordOpened({ language: "en" }), 401, "not_signed_in");
    });

    test("a change asks for sign-in, then a subscription, before saying whether the medicine exists", async () => {
      const { client } = await signedInWithoutSubscription();
      await rejectsWith(client.archiveMedicine(missing), 402, "subscription_required");
      await rejectsWith(
        client.takeDoses({ doses: [{ id: missing, version: 1 }] }),
        402,
        "subscription_required",
      );
      await client.signOut();
      await rejectsWith(client.archiveMedicine(missing), 401, "not_signed_in");
      await rejectsWith(
        client.takeDoses({ doses: [{ id: missing, version: 1 }] }),
        401,
        "not_signed_in",
      );
    });

    test("SUB-12: after a subscription lapses, Today, Medicines, History, medicine activity, reports and badges still read, pausing and deleting a medicine still work, and every other change asks for a subscription", async () => {
      const { client, subscribe, lapse } = await signedInWithoutSubscription();
      await subscribe();
      const made = await client.createMedicine(losartana(client));
      const [morning, evening] = (await client.day(today)).groups.flatMap(({ doses }) => doses);
      const taken = await client.takeDoses({
        doses: [{ id: morning!.id, version: morning!.version }],
        takenAt: "2026-12-04T11:00:00.000Z",
      });
      const refillId = client.newId();
      await client.recordStock(made.id, { id: refillId, kind: "refill", quantity: 30 });
      await lapse();
      expect(await client.subscription()).toEqual({ active: false, expiresAt: null });

      const [medicine] = await client.listMedicines();
      expect(medicine).toMatchObject({ name: "Losartana", stock: 59 });
      expect(await client.day(today)).toMatchObject({
        groups: [{ doses: [{ id: evening!.id, status: "pending" }] }],
        done: [{ id: morning!.id, status: "taken" }],
      });
      expect(await client.history(today)).toMatchObject({
        doses: [{ id: morning!.id }, { id: evening!.id }],
        refills: [{ id: refillId, quantity: 30 }],
      });
      expect(await client.medicineActivity(made.id)).toMatchObject({
        doses: [{ id: morning!.id, status: "taken" }],
        refills: [{ id: refillId, quantity: 30 }],
      });
      expect((await client.report({ period: "week" })).outcomes).toMatchObject({ onTime: 1 });
      expect(
        (await client.reportPdf({ period: "week", language: "en" })).byteLength,
      ).toBeGreaterThan(0);
      expect((await client.achievements()).progress.takenTotal.current).toBe(1);

      const morningNow = taken.doses[0]!;
      const eveningNow = { id: evening!.id, version: evening!.version };
      for (const change of [
        () => client.createMedicine(losartana(client)),
        () => client.draftMedicines({ text: "Dipirona 500 mg" }),
        () => client.updateMedicine(made.id, { version: made.version, name: "Losartan" }),
        () => client.resumeMedicine(made.id),
        () => client.archiveMedicine(made.id),
        () => client.restoreMedicine(made.id),
        () => client.setCourseEnd(made.id, { courseEndsAt: null, courseEndsAtStock: 5 }),
        () => client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 10 }),
        () => client.takeDoses({ doses: [eveningNow] }),
        () => client.skipDoses({ doses: [eveningNow] }),
        () => client.undoDoses({ doses: [{ id: morningNow.id, version: morningNow.version }] }),
        () => client.takeAsNeeded(made.id, { id: client.newId(), amount: 1 }),
        () => client.editDose(morningNow.id, { version: morningNow.version, status: "skipped" }),
        () => client.deleteDoses({ doses: [eveningNow] }),
        () => client.editRefill(refillId, { quantity: 20 }),
        () => client.deleteRefill(refillId),
      ]) {
        await rejectsWith(change(), 402, "subscription_required");
      }
      expect(await client.listMedicines()).toEqual([medicine]);

      expect(await client.pauseMedicine(made.id, { until: null })).toMatchObject({
        status: "paused",
      });
      await rejectsWith(client.resumeMedicine(made.id), 402, "subscription_required");
      await client.deleteMedicine(made.id);
      expect(await client.listMedicines()).toEqual([]);
    });

    test("subscribing lets changes through as soon as the subscription is checked again", async () => {
      const { client, subscribe } = await signedInWithoutSubscription();
      await subscribe();
      expect(await client.subscription()).toMatchObject({ active: true });
      await client.createMedicine(losartana(client));
      expect(await client.listMedicines()).toHaveLength(1);
    });

    test("a subscriber learns where to manage the subscription", async () => {
      const { client, subscribe } = await signedInWithoutSubscription();
      expect(await client.subscriptionManagement()).toEqual({
        store: null,
        renews: false,
        url: null,
        plan: null,
        trial: false,
      });
      await subscribe();
      expect(await client.subscriptionManagement()).toEqual({
        store: "app_store",
        renews: true,
        url: "https://apps.apple.com/account/subscriptions",
        plan: "yearly",
        trial: false,
      });
    });

    test("SET-1: a subscriber learns the plan, and whether it's in the free week", async () => {
      const { client, subscribe } = await signedInWithoutSubscription();
      await subscribe({ plan: "yearly", trial: true });
      expect(await client.subscriptionManagement()).toMatchObject({ plan: "yearly", trial: true });
      await subscribe({ plan: "monthly" });
      expect(await client.subscriptionManagement()).toMatchObject({
        plan: "monthly",
        trial: false,
      });
    });

    test("asks for a sign-in before checking a subscription", async () => {
      const { client } = await signedInWithoutSubscription();
      await client.signOut();
      await rejectsWith(client.subscription(), 401, "not_signed_in");
      await rejectsWith(client.subscriptionManagement(), 401, "not_signed_in");
    });
  });
}
