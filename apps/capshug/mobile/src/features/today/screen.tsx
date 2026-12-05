import { dayQueryOptions, useCapshugClient, useIsOffline, useMedicines } from "@capshug/client";
import type { Dose, Medicine, Today } from "@capshug/contracts";
import { useQuery } from "@tanstack/react-query";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import {
  Button,
  EmptyState,
  ErrorState,
  FloatingBar,
  Icon,
  IconButton,
  Loading,
  OfflineNote,
  Text,
  useClock,
  useLanguage,
  useNow,
  useRenderAgainAt,
  useToday,
} from "../../ui/index.ts";
import { useLapsed, useWhenSubscribed } from "../paywall/gate.ts";
import { openPaywall } from "../paywall/refusal.ts";
import { RemindersBlocked } from "../reminders/blocked.tsx";
import { useDoseActions, type DoseActions, type DoseRow } from "./actions.ts";
import { DoseLine, Section } from "./dose-line.tsx";
import { isLateBy, nextChangeAt, todayPlan, type LaterGroup } from "./plan.ts";
import { loadProblem } from "./problems.ts";
import { doneText, doseDetail, dueTime, laterText, leftText, undoText } from "./wording.ts";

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

function wholeSecondAfterSoonest(...moments: readonly (number | null)[]) {
  const known = moments.filter((moment) => moment !== null);
  return known.length === 0 ? null : (Math.floor(Math.min(...known) / second) + 1) * second;
}

function latest(...instants: readonly string[]) {
  return new Date(Math.max(...instants.map((instant) => Date.parse(instant)))).toISOString();
}

export function TodayScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconButton
              icon="account"
              label={t("account.title")}
              onPress={() => router.push("/account")}
            />
          ),
        }}
      />
      <TodayContent />
    </>
  );
}

function TodayContent() {
  const { t } = useLanguage();
  const today = useToday();
  const day = useDayAsItChanges(today);
  const medicines = useMedicines();
  const offline = useIsOffline();

  if ((day.isPending || medicines.isPending) && offline) {
    return (
      <View className="flex-1 bg-background px-4 pt-3">
        <EmptyState title={t("today.notSaved")} />
      </View>
    );
  }
  if (day.isPending || medicines.isPending) return <Loading label={t("today.title")} />;
  if (!day.data || !medicines.data) {
    return (
      <ErrorState
        title={loadProblem(t, day.error ?? medicines.error)}
        retryLabel={t("app.retry")}
        onRetry={() => {
          if (day.isError) void day.refetch();
          if (medicines.isError) void medicines.refetch();
        }}
      />
    );
  }
  return (
    <TodayList
      day={day.data}
      readAt={new Date(day.dataUpdatedAt).toISOString()}
      medicines={medicines.data}
      offline={offline}
    />
  );
}

function TodayList({
  day,
  readAt,
  medicines,
  offline,
}: {
  day: Today;
  readAt: string;
  medicines: readonly Medicine[];
  offline: boolean;
}) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const router = useRouter();
  const now = latest(useNow(), readAt);
  const actions = useDoseActions(now);
  const lapsed = useLapsed();
  const whenSubscribed = useWhenSubscribed();
  const [opened, setOpened] = useState<readonly string[]>([]);
  const byId = new Map(medicines.map((medicine) => [medicine.id, medicine]));
  const rows = (doses: readonly Dose[]): DoseRow[] =>
    doses.flatMap((dose) => {
      const medicine = byId.get(dose.medicineId);
      return medicine ? [{ dose, medicine }] : [];
    });
  const plan = todayPlan(day, now);
  const nextChange = nextChangeAt(day, now);
  useRenderAgainAt(
    wholeSecondAfterSoonest(
      nextChange === null ? null : Date.parse(nextChange),
      actions.undoEndsAt,
    ),
  );
  const dueNow = rows(plan.dueNow);
  const missed = rows(plan.missed);
  const done = rows(plan.done);
  const nothingToday = plan.left === 0 && missed.length === 0 && done.length === 0;
  const hasMedicines = medicines.some(({ status }) => status !== "archived");
  const toggle = (dueAt: string) =>
    setOpened(
      opened.includes(dueAt) ? opened.filter((open) => open !== dueAt) : [...opened, dueAt],
    );

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3 px-4 pt-3 pb-28"
        contentInsetAdjustmentBehavior="automatic"
        onScrollBeginDrag={actions.dismissUndo}
      >
        {offline ? <OfflineNote>{t("today.offline")}</OfflineNote> : null}
        {lapsed ? <SubscriptionEnded /> : <RemindersBlocked medicines={medicines} />}
        {nothingToday ? (
          hasMedicines ? (
            <EmptyState title={t("today.nothingToday")} />
          ) : (
            <EmptyState title={t("medicines.empty")}>
              <View className="mt-2 self-stretch">
                <Button
                  label={t("medicines.add")}
                  onPress={whenSubscribed(() => router.push("/medicines/add"))}
                />
              </View>
            </EmptyState>
          )
        ) : plan.left > 0 ? (
          <Text variant="quiet">{leftText(t, plan.left)}</Text>
        ) : missed.length === 0 ? (
          <Text variant="quiet">{t("today.allDone")}</Text>
        ) : null}
        {dueNow.length > 0 ? (
          <Section title={t("today.dueNow")}>
            {dueNow.map((row) => {
              const time = dueTime(clock, row.dose);
              const late = isLateBy(row.dose, now);
              return (
                <DoseLine
                  key={row.dose.id}
                  row={row}
                  late={late ? { label: t("today.lateSince", { time }), time } : undefined}
                  detail={doseDetail(t, locale, row.dose, row.medicine, late ? null : time)}
                >
                  <OpenDoseButtons row={row} actions={actions} take="primary" />
                </DoseLine>
              );
            })}
            {dueNow.length > 1 ? (
              <View className="pt-2">
                <Button
                  kind="secondary"
                  label={t("today.tookAll")}
                  onPress={() => actions.takeAll(dueNow)}
                />
              </View>
            ) : null}
          </Section>
        ) : null}
        {missed.length > 0 ? (
          <Section title={t("today.missed")}>
            {missed.map((row) => (
              <DoseLine
                key={row.dose.id}
                row={row}
                detail={doseDetail(t, locale, row.dose, row.medicine, dueTime(clock, row.dose))}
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
                  label={t("today.tookIt")}
                  accessibilityLabel={t("today.tookItNamed", { name: row.medicine.name })}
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
            open={opened.includes(group.dueAt)}
            onToggle={() => toggle(group.dueAt)}
            actions={actions}
          />
        ))}
        {done.length > 0 ? (
          <Section title={t("today.done")}>
            {done.map((row) => {
              const detail = doseDetail(
                t,
                locale,
                row.dose,
                row.medicine,
                doneText(t, clock, row.dose),
              );
              const date = row.dose.localDue.slice(0, 10);
              return (
                <Pressable
                  key={row.dose.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${row.medicine.name}, ${detail}`}
                  onPress={whenSubscribed(() =>
                    router.push(`/history/${date}/doses/${row.dose.id}`),
                  )}
                  className="active:opacity-70"
                >
                  <DoseLine row={row} detail={detail}>
                    {row.dose.status === "taken" ? <Icon name="check" tone="brand" /> : null}
                    <Icon name="next" tone="quiet" />
                  </DoseLine>
                </Pressable>
              );
            })}
          </Section>
        ) : null}
      </ScrollView>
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
    </View>
  );
}

function SubscriptionEnded() {
  const { t } = useLanguage();
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <View className="gap-1">
        <Text variant="label">{t("reminders.stopped")}</Text>
        <Text variant="quiet">{t("reminders.stoppedBody")}</Text>
      </View>
      <Button label={t("paywall.subscribe")} onPress={openPaywall} />
    </View>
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
        label={t("today.take")}
        accessibilityLabel={t("today.takeNamed", { name: row.medicine.name })}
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
  const line = laterText(t, clock, group);
  return (
    <Section>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={line}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        className="min-h-12 flex-row items-center justify-between gap-3"
      >
        <Text variant="label">{line}</Text>
        <View className={open ? "rotate-90" : ""}>
          <Icon name="next" tone="quiet" />
        </View>
      </Pressable>
      {open
        ? rows.map((row) => (
            <DoseLine
              key={row.dose.id}
              row={row}
              detail={doseDetail(t, locale, row.dose, row.medicine, null)}
            >
              <OpenDoseButtons row={row} actions={actions} take="secondary" />
            </DoseLine>
          ))
        : null}
    </Section>
  );
}
