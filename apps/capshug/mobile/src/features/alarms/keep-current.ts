import {
  CapshugApiError,
  CapshugOfflineError,
  endsSession,
  updateMedicineMutationOptions,
  type CapshugClient,
} from "@capshug/client";
import type { DoseVerb, Person } from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import { isTransient } from "@quintal/api/client";
import type { AlarmClock, PhoneAlarm } from "@quintal/apple";
import type { ErrorReporting } from "@quintal/integrations/mobile";
import { matchQuery, MutationObserver, type QueryClient } from "@tanstack/react-query";
import { addDays, localDate } from "../../ui/dates.ts";
import { oldRemindersKey } from "../reminders/old-reminders.ts";
import { requiresSubscription } from "../paywall/requires-subscription.ts";
import { onScheduleChange } from "../reminders/schedule-changes.ts";
import { alarmHorizonDays, coveredDoses, planAlarms, type PlannedAlarm } from "./plan.ts";

export const alarmAccessKey = ["capshug-phone", "alarm-access"] as const;

const daysToLoad = Array.from({ length: alarmHorizonDays + 2 }, (_, index) => index - 1);

function alarmTitle(
  t: Translate,
  person: string | undefined,
  name: string | undefined,
  context: DoseVerb,
) {
  if (person === undefined) {
    return name === undefined
      ? t("reminders.dueMany", { context })
      : t("reminders.dueOne", { name, context });
  }
  return name === undefined
    ? t("reminders.dueForMany", { person, context })
    : t("reminders.dueForOne", { person, name, context });
}

function inOneLine(t: Translate, names: readonly string[]) {
  return t("reminders.list", { rest: names.slice(0, -1).join(", "), last: names.at(-1) ?? "" });
}

function phoneAlarm(
  t: Translate,
  plan: PlannedAlarm,
  names: ReadonlyMap<string, string>,
  people: readonly Person[],
): PhoneAlarm {
  const [only] = plan.medicineIds;
  const reminded = people
    .filter(({ id }) => plan.personIds.includes(id))
    .map(({ isSelf, name }) => (isSelf ? undefined : name));
  const [person] = reminded;
  const name = plan.medicineIds.length === 1 && only !== undefined ? names.get(only) : undefined;
  if (reminded.length > 1) {
    return {
      id: plan.id,
      at: plan.at,
      title: t("reminders.dueTogether", {
        people: inOneLine(
          t,
          reminded.map((person) => person ?? t("people.me")),
        ),
      }),
      take: plan.take ? { label: t("reminders.openApp"), doses: plan.doses } : null,
    };
  }
  return {
    id: plan.id,
    at: plan.at,
    title: alarmTitle(t, person, name, plan.verb),
    take: plan.take
      ? { label: t("reminders.take", { context: plan.verb }), doses: plan.doses }
      : null,
  };
}

function notRegisteredHere(error: unknown) {
  return error instanceof CapshugApiError && error.body.error === "device_not_found";
}

export function keepAlarmsCurrent({
  clock,
  preserveOld,
  client,
  queryClient,
  t,
  deviceId,
  ready,
  reporting,
  appReturns,
  onSwitchedToNotifications,
  now = () => Date.now(),
}: {
  clock: AlarmClock;
  preserveOld: () => Promise<boolean>;
  client: CapshugClient;
  queryClient: QueryClient;
  t: Translate;
  deviceId: () => Promise<string>;
  ready: Promise<unknown>;
  reporting: ErrorReporting;
  appReturns: (onReturn: () => void) => () => void;
  onSwitchedToNotifications: (names: readonly string[]) => void;
  now?: () => number;
}) {
  let running: Promise<void> | null = null;
  let again = false;
  let reported: string | null = null;

  async function schedule() {
    const at = now();
    const [medicines, people, ...days] = await Promise.all([
      client.listMedicines(),
      client.people(),
      ...daysToLoad.map((days) => client.day(addDays(localDate(at), days))),
    ]);
    const plans = planAlarms(days, medicines, new Date(at).toISOString());
    const names = new Map(medicines.map(({ id, name }) => [id, name]));
    const idsFromIOS = await clock.replace(plans.map((plan) => phoneAlarm(t, plan, names, people)));
    const scheduled = new Set(idsFromIOS.map((id) => id.toLowerCase()));
    return coveredDoses(plans.filter(({ id }) => scheduled.has(id)));
  }

  async function report(doseIds: string[]) {
    const key = doseIds.join();
    if (key === reported) return;
    try {
      await client.reportAlarmCoverage(await deviceId(), { doseIds });
      reported = key;
    } catch (error) {
      if (!notRegisteredHere(error)) throw error;
    }
  }

  const fallback = { source: "alarm-fallback" };

  async function switchToNotifications() {
    const onAlarm = (await client.listMedicines()).filter(({ alert }) => alert === "alarm");
    for (const { id, version } of onAlarm) {
      try {
        await new MutationObserver(queryClient, {
          ...updateMedicineMutationOptions(client),
          meta: fallback,
        }).mutate({
          medicineId: id,
          changes: { version, alert: "notification" },
        });
      } catch (error) {
        if (requiresSubscription(error) || error instanceof CapshugOfflineError) return;
        throw error;
      }
    }
    const named = onAlarm.filter(({ status }) => status !== "archived").map(({ name }) => name);
    if (named.length > 0) onSwitchedToNotifications(named);
  }

  async function write() {
    if (await preserveOld()) return;
    const access = await clock.access();
    if (access === "unsupported") return;
    try {
      if (access === "denied") await switchToNotifications();
      await report(access === "allowed" ? await schedule() : []);
    } catch (error) {
      if (!endsSession(error)) throw error;
      await clock.replace([]);
      reported = null;
    }
  }

  async function writeUntilSettled() {
    await ready;
    do {
      again = false;
      await write().catch((error: unknown) => {
        if (!isTransient(error)) reporting.report(error, { where: "app", fatal: false });
      });
    } while (again);
  }

  function refresh() {
    if (running) {
      again = true;
      return running;
    }
    running = writeUntilSettled().finally(() => {
      running = null;
    });
    return running;
  }

  const stopChanges = onScheduleChange(client, queryClient, () => void refresh(), fallback);
  const stopAccess = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    if (
      matchQuery({ queryKey: alarmAccessKey, exact: true }, event.query) ||
      (event.query.state.data === false &&
        matchQuery({ queryKey: oldRemindersKey, exact: true }, event.query))
    )
      void refresh();
  });
  const stopReturns = appReturns(() => void refresh());
  void refresh();
  return {
    refresh,
    async resolved(doseIds: readonly string[]) {
      await clock.cancel(doseIds);
      await refresh();
    },
    stop() {
      stopChanges();
      stopAccess();
      stopReturns();
    },
  };
}
