import {
  dayQueryOptions,
  useCapshugClient,
  useDosesWaiting,
  useIsOffline,
  useMedicines,
} from "@capshug/client";
import { doseVerb, type Dose, type Medicine, type Today } from "@capshug/contracts";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import {
  Button,
  EmptyState,
  ErrorState,
  FloatingBar,
  Icon,
  IconButton,
  Loading,
  readableWidth,
  Text,
  useClock,
  useLanguage,
  useNow,
  useRenderAgainAt,
  useToday,
  detailList,
} from "../../ui/index.ts";
import { writeWeekday } from "../../ui/dates.ts";
import { TabHeader } from "../account/tab-header.tsx";
import { useLapsed, useWhenSubscribed } from "../paywall/gate.ts";
import { openPaywall } from "../paywall/refusal.ts";
import { RemindersBlocked } from "../reminders/blocked.tsx";
import { takesAsNeeded } from "../take-as-needed/eligible.ts";
import { useOpenTakeAsNeeded } from "../take-as-needed/open.ts";
import { useDoseActions, type DoseActions, type DoseRow } from "./actions.ts";
import { useFollowPhoneTimeZone } from "./follow-time-zone.ts";
import { DoseLine, Section } from "./dose-line.tsx";
import { wallTimeOf } from "./clock-time.ts";
import {
  isLateBy,
  laterOpenAtFirst,
  nextChangeAt,
  nextScheduledDose,
  snoozedUntil,
  todayPlan,
  type LaterGroup,
} from "./plan.ts";
import { loadProblem } from "./problems.ts";
import {
  doneText,
  doseFacts,
  dueTime,
  laterCount,
  nextDoseText,
  undoText,
  spokenRow,
} from "./wording.ts";

const second = 1000;

function useDayAsItChanges(date: string) {
  return useQuery({
    ...dayQueryOptions(useCapshugClient(), date),
    refetchInterval: ({ state }) => {
      const now = new Date();
      const midnight = new Date(now).setHours(24, 0, 0, 0);
      const next = state.data ? nextChangeAt(state.data, now.toISOString()) : null;
      return (
        Math.min(midnight, next === null ? midnight : Date.parse(next)) - now.getTime() + second
      );
    },
  });
}

function useOpenMedicine() {
  const router = useRouter();
  return (medicine: Medicine) => () => router.navigate(`/(tabs)/(today)/medicines/${medicine.id}`);
}

function wholeSecondAfterSoonest(...moments: readonly (number | null)[]) {
  const known = moments.filter((moment) => moment !== null);
  return known.length === 0 ? null : (Math.floor(Math.min(...known) / second) + 1) * second;
}

function latest(...instants: readonly string[]) {
  return new Date(Math.max(...instants.map((instant) => Date.parse(instant)))).toISOString();
}

function TodayPage({
  date,
  onScrollBeginDrag,
  children,
}: {
  date: string;
  onScrollBeginDrag?: () => void;
  children: ReactNode;
}) {
  const { locale } = useLanguage();
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName={`${readableWidth} gap-3 px-4 pt-3 pb-28`}
      contentInsetAdjustmentBehavior="automatic"
      onScrollBeginDrag={onScrollBeginDrag}
    >
      <Text variant="quiet">{writeWeekday(date, locale)}</Text>
      {children}
    </ScrollView>
  );
}

export function TodayScreen() {
  return (
    <>
      <TabHeader />
      <TodayContent />
    </>
  );
}

function TodayContent() {
  const { t } = useLanguage();
  const today = useToday();
  const day = useDayAsItChanges(today);
  useFollowPhoneTimeZone(day.data, day.dataUpdatedAt);
  const medicines = useMedicines();
  const offline = useIsOffline();

  if ((day.isPending || medicines.isPending) && offline) {
    return (
      <TodayPage date={today}>
        <EmptyState title={t("today.notSaved")} />
      </TodayPage>
    );
  }
  if (day.isPending || medicines.isPending) {
    return (
      <TodayPage date={today}>
        <Loading label={t("today.title")} />
      </TodayPage>
    );
  }
  if (!day.data || !medicines.data) {
    return (
      <TodayPage date={today}>
        <ErrorState
          title={loadProblem(t, day.error ?? medicines.error)}
          retryLabel={t("app.retry")}
          onRetry={() => {
            if (day.isError) void day.refetch();
            if (medicines.isError) void medicines.refetch();
          }}
        />
      </TodayPage>
    );
  }
  return (
    <TodayList
      day={day.data}
      readAt={new Date(day.dataUpdatedAt).toISOString()}
      medicines={medicines.data}
    />
  );
}

function TodayList({
  day,
  readAt,
  medicines,
}: {
  day: Today;
  readAt: string;
  medicines: readonly Medicine[];
}) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const router = useRouter();
  const now = latest(useNow(), readAt);
  const actions = useDoseActions(now);
  const lapsed = useLapsed();
  const waiting = useDosesWaiting();
  const whenSubscribed = useWhenSubscribed();
  const openMedicine = useOpenMedicine();
  const [toggled, setToggled] = useState<Readonly<Record<string, boolean>>>({});
  const byId = new Map(medicines.map((medicine) => [medicine.id, medicine]));
  const rows = (doses: readonly Dose[]): DoseRow[] =>
    doses.flatMap((dose) => {
      const medicine = byId.get(dose.medicineId);
      return medicine ? [{ dose, medicine }] : [];
    });
  const plan = todayPlan(day, now);
  const nextChange = nextChangeAt(day, now);
  const snoozed = snoozedUntil(plan.dueNow, now);
  useRenderAgainAt(
    wholeSecondAfterSoonest(
      nextChange === null ? null : Date.parse(nextChange),
      actions.undoEndsAt,
      snoozed === null ? null : Date.parse(snoozed.until),
    ),
  );
  const dueNow = rows(plan.dueNow);
  const missed = rows(plan.missed);
  const done = rows(plan.done);
  const whenNeeded = medicines
    .filter(takesAsNeeded)
    .sort((a, b) => a.name.localeCompare(b.name, locale, { sensitivity: "base" }));
  const nothingToday = plan.left === 0 && missed.length === 0 && done.length === 0;
  const nextDoseAt = nothingToday ? nextScheduledDose(medicines, now) : null;
  const nextDose =
    nextDoseAt === null
      ? undefined
      : nextDoseText(t, locale, clock, day.date, nextDoseAt, day.timeZone ?? undefined);
  const hasMedicines = medicines.some(({ status }) => status !== "archived");
  const openAtFirst = laterOpenAtFirst(plan);
  const isOpen = (dueAt: string) => toggled[dueAt] ?? openAtFirst.has(dueAt);

  return (
    <>
      <TodayPage date={day.date} onScrollBeginDrag={actions.dismissUndo}>
        {lapsed ? (
          <SubscriptionEnded
            today={day.date}
            stopsOn={day.remindersStopOn}
            neverSubscribed={day.remindersStopReason === "never_subscribed"}
          />
        ) : null}
        <RemindersBlocked medicines={medicines} />
        {nothingToday ? (
          hasMedicines ? (
            <EmptyState
              title={t("today.nothingToday", {
                context: doseVerb(...medicines.map(({ form }) => form)),
              })}
              hint={nextDose}
            />
          ) : (
            <EmptyState title={t("medicines.empty")}>
              <View className="mt-2 self-stretch">
                <Button
                  label={t("medicines.add")}
                  onPress={whenSubscribed(() => router.navigate("/medicines/add"))}
                />
              </View>
            </EmptyState>
          )
        ) : plan.left === 0 && missed.length === 0 ? (
          <EmptyState title={t("today.allDone")} />
        ) : null}
        {dueNow.length > 0 ? (
          <Section
            title={t("today.dueNow", {
              context: doseVerb(...dueNow.map(({ medicine }) => medicine.form)),
            })}
          >
            {dueNow.map((row) => {
              const time = dueTime(clock, row.dose);
              const late = isLateBy(row.dose, now);
              return (
                <DoseLine
                  key={row.dose.id}
                  medicine={row.medicine}
                  late={late ? { label: t("today.lateSince", { time }), time } : undefined}
                  facts={doseFacts(t, locale, row.dose, row.medicine, late ? null : time)}
                  onOpen={openMedicine(row.medicine)}
                >
                  <OpenDoseButtons row={row} actions={actions} take="primary" />
                </DoseLine>
              );
            })}
            {snoozed ? (
              <View className="flex-row items-start gap-2">
                <View className="min-w-0 flex-1">
                  <Text variant="quiet">
                    {t("today.snoozedUntil", {
                      time: clock.writeTime(wallTimeOf(snoozed.until, snoozed.dose)),
                    })}
                  </Text>
                </View>
                {waiting.has(snoozed.dose.id) ? (
                  <Text variant="quiet">{t("today.willSync")}</Text>
                ) : null}
              </View>
            ) : null}
            <View className="flex-row gap-2 pt-2">
              <View className="flex-1">
                <Button
                  kind="secondary"
                  label={t("today.snooze")}
                  onPress={() => actions.snooze(dueNow)}
                />
              </View>
              {dueNow.length > 1 ? (
                <View className="flex-1">
                  <Button
                    kind="secondary"
                    label={t("today.tookAll", {
                      context: doseVerb(...dueNow.map(({ medicine }) => medicine.form)),
                    })}
                    onPress={() => actions.takeAll(dueNow)}
                  />
                </View>
              ) : null}
            </View>
          </Section>
        ) : null}
        {missed.length > 0 ? (
          <Section
            title={t("today.missed", {
              context: doseVerb(...missed.map(({ medicine }) => medicine.form)),
            })}
          >
            {missed.map((row) => (
              <DoseLine
                key={row.dose.id}
                medicine={row.medicine}
                facts={doseFacts(t, locale, row.dose, row.medicine, dueTime(clock, row.dose))}
                onOpen={openMedicine(row.medicine)}
              >
                <IconButton
                  icon="skip"
                  tone="quiet"
                  label={t("today.skipNamed", { name: row.medicine.name })}
                  onPress={() => actions.skip(row)}
                />
                <Button
                  kind="secondary"
                  size="compact"
                  label={t("today.tookIt", { context: doseVerb(row.medicine.form) })}
                  accessibilityLabel={t("today.tookItNamed", {
                    name: row.medicine.name,
                    context: doseVerb(row.medicine.form),
                  })}
                  onPress={() => actions.tookIt(row)}
                />
              </DoseLine>
            ))}
          </Section>
        ) : null}
        {plan.later.map((group) => (
          <LaterTime
            key={group.dueAt}
            group={group}
            rows={rows(group.doses)}
            open={isOpen(group.dueAt)}
            onToggle={() => setToggled({ ...toggled, [group.dueAt]: !isOpen(group.dueAt) })}
            actions={actions}
          />
        ))}
        {whenNeeded.length > 0 ? <WhenNeeded medicines={whenNeeded} /> : null}
        {done.length > 0 ? (
          <Section title={t("today.done")}>
            {done.map((row) => {
              const facts = doseFacts(
                t,
                locale,
                row.dose,
                row.medicine,
                doneText(t, clock, row.dose, row.medicine),
              );
              const willSync = waiting.has(row.dose.id);
              const date = row.dose.localDue.slice(0, 10);
              return (
                <Pressable
                  key={row.dose.id}
                  accessibilityRole="button"
                  accessibilityLabel={spokenRow(row.medicine, [
                    ...detailList(facts),
                    willSync ? t("today.willSync") : null,
                  ])}
                  onPress={whenSubscribed(() =>
                    router.navigate(`/history/${date}/doses/${row.dose.id}`),
                  )}
                  className="active:opacity-70"
                >
                  <DoseLine
                    medicine={row.medicine}
                    facts={facts}
                    status={willSync ? t("today.willSync") : undefined}
                  >
                    <Icon name="next" tone="quiet" />
                  </DoseLine>
                </Pressable>
              );
            })}
          </Section>
        ) : null}
      </TodayPage>
      {actions.undoable ? (
        <FloatingBar>
          <View className="flex-1">
            <Text>{undoText(t, actions.undoable)}</Text>
          </View>
          <Button
            kind="secondary"
            label={t("today.undo")}
            onPress={() => actions.undo(plan.done)}
          />
        </FloatingBar>
      ) : null}
    </>
  );
}

function SubscriptionEnded({
  today,
  stopsOn,
  neverSubscribed,
}: {
  today: string;
  stopsOn: string | null;
  neverSubscribed: boolean;
}) {
  const { t, locale } = useLanguage();
  const date =
    stopsOn === null
      ? ""
      : new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(
          Date.parse(`${stopsOn}T00:00:00Z`),
        );
  const stopped = stopsOn !== null && stopsOn < today;
  const body =
    stopsOn === null
      ? t("paywall.endedChanges")
      : neverSubscribed
        ? stopped
          ? t("paywall.noPlanStopped")
          : t("paywall.noPlanBody", { date })
        : stopped
          ? t("paywall.endedStopped")
          : t("paywall.endedBody", { date });
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <View className="gap-1">
        <Text variant="label">{t(neverSubscribed ? "paywall.noPlan" : "paywall.ended")}</Text>
        <Text variant="quiet">{body}</Text>
      </View>
      <Button label={t("paywall.subscribe")} onPress={openPaywall} />
    </View>
  );
}

function WhenNeeded({ medicines }: { medicines: readonly Medicine[] }) {
  const { t } = useLanguage();
  const take = useOpenTakeAsNeeded();
  const openMedicine = useOpenMedicine();
  return (
    <Section title={t("today.whenNeeded")}>
      {medicines.map((medicine) => (
        <DoseLine
          key={medicine.id}
          medicine={medicine}
          facts={{ text: null }}
          onOpen={openMedicine(medicine)}
        >
          <Button
            kind="secondary"
            size="compact"
            label={t("today.take", { context: doseVerb(medicine.form) })}
            accessibilityLabel={t("today.takeNamed", {
              name: medicine.name,
              context: doseVerb(medicine.form),
            })}
            onPress={() => take(medicine)}
          />
        </DoseLine>
      ))}
    </Section>
  );
}

function OpenDoseButtons({
  row,
  actions,
  take,
}: {
  row: DoseRow;
  actions: DoseActions;
  take: "primary" | "secondary";
}) {
  const { t } = useLanguage();
  return (
    <>
      <IconButton
        icon="skip"
        tone="quiet"
        label={t("today.skipNamed", { name: row.medicine.name })}
        onPress={() => actions.skip(row)}
      />
      <Button
        kind={take}
        size="compact"
        label={t("today.take", { context: doseVerb(row.medicine.form) })}
        accessibilityLabel={t("today.takeNamed", {
          name: row.medicine.name,
          context: doseVerb(row.medicine.form),
        })}
        onPress={() => actions.take(row)}
      />
    </>
  );
}

function LaterTime({
  group,
  rows,
  open,
  onToggle,
  actions,
}: {
  group: LaterGroup;
  rows: readonly DoseRow[];
  open: boolean;
  onToggle: () => void;
  actions: DoseActions;
}) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const openMedicine = useOpenMedicine();
  const time = clock.writeTime(group.time);
  const count = laterCount(t, group);
  return (
    <Section>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${time}, ${count}`}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        className="min-h-12 flex-row items-center justify-between gap-3"
      >
        <Text variant="label">{time}</Text>
        <View className="flex-row items-center gap-2">
          <Text variant="quiet">{count}</Text>
          <View className={open ? "rotate-90" : ""}>
            <Icon name="next" tone="quiet" />
          </View>
        </View>
      </Pressable>
      {open
        ? rows.map((row) => (
            <DoseLine
              key={row.dose.id}
              medicine={row.medicine}
              facts={doseFacts(t, locale, row.dose, row.medicine, null)}
              onOpen={openMedicine(row.medicine)}
            >
              <OpenDoseButtons row={row} actions={actions} take="secondary" />
            </DoseLine>
          ))
        : null}
    </Section>
  );
}
