import {
  dayQueryOptions,
  doseChange,
  useCapshugClient,
  useIsOffline,
  useMedicines,
} from "@capshug/client";
import type { Dose, Medicine, Today } from "@capshug/contracts";
import { useIsMutating, useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import {
  Button,
  CapsuleHeart,
  EmptyState,
  ErrorState,
  FloatingBar,
  Loading,
  Text,
  TwoColumns,
  useLanguage,
  useNow,
  usePageWidth,
  useRenderAgainAt,
  useToday,
  useWideScreen,
} from "../../ui/index.ts";
import { writeWeekday } from "../../ui/dates.ts";
import { TabHeader } from "../account/tab-header.tsx";
import { useTrackingAccess } from "../paywall/gate.ts";
import { RemindersBlocked } from "../reminders/blocked.tsx";
import { takesAsNeeded } from "../take-as-needed/eligible.ts";
import { useDoseActions, type DoseRow } from "./actions.ts";
import { useFollowPhoneTimeZone } from "./follow-time-zone.ts";
import { laterOpenAtFirst, nextChangeAt, snoozedUntil, todayPlan } from "./plan.ts";
import { loadProblem } from "./problems.ts";
import { undoText } from "./wording.ts";
import { NothingToday } from "./nothing-today.tsx";
import { Done, DueNow, Later, LaterTime, Missed, WhenNeeded } from "./sections.tsx";
import { SubscriptionEnded } from "./subscription-ended.tsx";

const second = 1000;

function useDayAsItChanges(date: string) {
  const recording = useIsMutating(doseChange) > 0;
  return useQuery({
    ...dayQueryOptions(useCapshugClient(), date),
    refetchInterval: ({ state }) => {
      if (recording) return false;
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
  const width = usePageWidth();
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName={`${width} gap-3 pt-3 pb-28`}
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
  const { t } = useLanguage();
  const now = latest(useNow(), readAt);
  const actions = useDoseActions(now, day.date, day.timeZone);
  const access = useTrackingAccess();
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
  const undoable = actions.undoable?.doses.every(
    (dose) =>
      !dose.localDue.startsWith(day.date) ||
      day.done.some(({ id, version }) => id === dose.id && version === dose.version),
  )
    ? actions.undoable
    : undefined;
  const nothingToday = plan.left === 0 && missed.length === 0 && done.length === 0;
  const openAtFirst = laterOpenAtFirst(plan);
  const isOpen = (dueAt: string) => toggled[dueAt] ?? openAtFirst.has(dueAt);
  const laterTimes = plan.later.map((group) => (
    <LaterTime
      key={group.dueAt}
      group={group}
      rows={rows(group.doses)}
      open={isOpen(group.dueAt)}
      onToggle={() => setToggled({ ...toggled, [group.dueAt]: !isOpen(group.dueAt) })}
      actions={actions}
    />
  ));
  const dueNowSection = (
    <DueNow rows={dueNow} snoozed={snoozed} now={now} timeZone={day.timeZone} actions={actions} />
  );

  return (
    <>
      <TodayPage date={day.date} onScrollBeginDrag={actions.dismissUndo}>
        {access.retry ? (
          <ErrorState
            title={t("subscription.checkFailed")}
            retryLabel={t("app.retry")}
            onRetry={access.retry}
          />
        ) : access.readOnly ? (
          <SubscriptionEnded
            overLimit={access.overLimit}
            today={day.date}
            stopsOn={day.remindersStopOn}
            neverSubscribed={day.remindersStopReason === "never_subscribed"}
          />
        ) : null}
        <RemindersBlocked medicines={medicines} stopsAt={day.remindersStopAt} />
        {nothingToday ? (
          <NothingToday medicines={medicines} day={day} now={now} />
        ) : plan.left === 0 && missed.length === 0 ? (
          <EmptyState
            title={t("today.allDone")}
            picture={<CapsuleHeart width={96} delay={200} />}
          />
        ) : null}
        <Sections
          dueNow={dueNow.length > 0 ? dueNowSection : null}
          missed={missed.length > 0 ? <Missed rows={missed} actions={actions} /> : null}
          later={laterTimes.length > 0 ? <Later>{laterTimes}</Later> : null}
          whenNeeded={medicines.some(takesAsNeeded) ? <WhenNeeded medicines={medicines} /> : null}
          done={done.length > 0 ? <Done rows={done} timeZone={day.timeZone} /> : null}
        />
      </TodayPage>
      {undoable ? (
        <FloatingBar>
          <View className="flex-1">
            <Text>{undoText(t, undoable)}</Text>
          </View>
          <Button kind="secondary" label={t("today.undo")} onPress={() => actions.undo()} />
        </FloatingBar>
      ) : null}
    </>
  );
}

function Sections({
  dueNow,
  missed,
  later,
  whenNeeded,
  done,
}: Record<"dueNow" | "missed" | "later" | "whenNeeded" | "done", ReactNode>) {
  const wide = useWideScreen();
  const toTake = dueNow !== null || whenNeeded !== null;
  const beside = done !== null || (toTake && (missed !== null || later !== null));
  if (!wide || !beside) {
    return (
      <>
        {dueNow}
        {missed}
        {later}
        {whenNeeded}
        {done}
      </>
    );
  }
  const waiting = (
    <>
      {missed}
      {later}
    </>
  );
  return (
    <TwoColumns
      left={
        toTake ? (
          <>
            {dueNow}
            {whenNeeded}
          </>
        ) : (
          waiting
        )
      }
      right={
        <>
          {toTake ? waiting : null}
          {done}
        </>
      }
    />
  );
}
