import {
  dayQueryOptions,
  doseChange,
  isOnDay,
  useCapshugClient,
  useIsOffline,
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
import { useChosenPerson } from "../people/chosen.tsx";
import {
  belongsTo,
  useNamedMedicines,
  usePersonToday,
  type ShownPerson,
} from "../people/people.ts";
import { TodayTabs } from "../people/person-choice.tsx";
import { RemindersBlocked } from "../reminders/blocked.tsx";
import { takesAsNeeded } from "../take-as-needed/eligible.ts";
import { useDoseActions, type DoseActions, type DoseRow } from "./actions.ts";
import { useFollowPhoneTimeZone } from "./follow-time-zone.ts";
import {
  dayWith,
  laterByPerson,
  laterKey,
  laterOpenAtFirst,
  nextChangeAt,
  snoozedUntil,
  todayPlan,
  type TodayPlan,
} from "./plan.ts";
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
  tabs,
  onScrollBeginDrag,
  children,
}: {
  date: string;
  tabs?: ReactNode;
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
      {tabs}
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
  const medicines = useNamedMedicines();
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
            if (medicines.isError) medicines.refetch();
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
      people={medicines.people}
    />
  );
}

function TodayList({
  day,
  readAt,
  medicines: everyones,
  people,
}: {
  day: Today;
  readAt: string;
  medicines: readonly Medicine[];
  people: readonly ShownPerson[];
}) {
  const { t } = useLanguage();
  const now = latest(useNow(), readAt);
  const actions = useDoseActions(now, day.date);
  const { chooseToday } = useChosenPerson();
  const person = usePersonToday(people, day.date);
  const medicines = belongsTo(everyones, person);
  const access = useTrackingAccess();
  const [toggled, setToggled] = useState<Readonly<Record<string, boolean>>>({});
  const byId = new Map(everyones.map((medicine) => [medicine.id, medicine]));
  const ownerOf = ({ personId }: Medicine) => people.find(({ id }) => id === personId);
  const tagOf = (medicine: Medicine) => (person ? undefined : ownerOf(medicine)?.label);
  const zoneOf = (owner: ShownPerson | undefined) =>
    owner?.isSelf === false ? owner.timeZone : day.timeZone;
  const rows = (doses: readonly Dose[]): DoseRow[] =>
    doses.flatMap((dose) => {
      const medicine = byId.get(dose.medicineId);
      if (!medicine) return [];
      const owner = ownerOf(medicine);
      const other = owner?.isSelf === false ? owner.label : undefined;
      return [{ dose, medicine, timeZone: zoneOf(owner), other, tag: tagOf(medicine) }];
    });
  const personOf = (dose: Dose) => byId.get(dose.medicineId)?.personId;
  const everyone = todayPlan(day, now);
  const plan = planFor(day, now, person, people, personOf, everyone);
  const nextChange = nextChangeAt(day, now);
  const snoozed = snoozedUntil(everyone.dueNow, now);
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
      !isOnDay(dose, day) ||
      day.done.some(({ id, version }) => id === dose.id && version === dose.version),
  )
    ? actions.undoable
    : undefined;
  const nothingToday = plan.left === 0 && missed.length === 0 && done.length === 0;
  const openAtFirst = laterOpenAtFirst(plan);
  const isOpen = (key: string) => toggled[key] ?? openAtFirst.has(key);
  const laterTimes = plan.later.map((group) => {
    const key = laterKey(group);
    return (
      <LaterTime
        key={key}
        group={group}
        rows={rows(group.doses)}
        tag={person ? undefined : people.find(({ id }) => id === group.personId)?.label}
        open={isOpen(key)}
        onToggle={() => setToggled({ ...toggled, [key]: !isOpen(key) })}
        actions={actions}
      />
    );
  });
  return (
    <>
      <TodayPage
        date={day.date}
        tabs={
          <TodayTabs
            people={people}
            person={person}
            due={new Set(everyone.dueNow.flatMap((dose) => personOf(dose) ?? []))}
            onChange={(personId) => chooseToday(personId, day.date)}
          />
        }
        onScrollBeginDrag={actions.dismissUndo}
      >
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
        <RemindersBlocked medicines={everyones} stopsAt={day.remindersStopAt} />
        {nothingToday ? (
          <NothingToday
            medicines={medicines}
            person={person}
            day={{ ...day, timeZone: zoneOf(person) }}
            now={now}
          />
        ) : plan.left === 0 && missed.length === 0 ? (
          <EmptyState
            title={t("today.allDone")}
            picture={<CapsuleHeart width={96} delay={200} />}
          />
        ) : null}
        <Sections
          dueNow={
            dueNow.length > 0 ? (
              <DueNowCards
                people={person ? [] : people}
                rows={dueNow}
                now={now}
                actions={actions}
              />
            ) : null
          }
          missed={missed.length > 0 ? <Missed rows={missed} actions={actions} /> : null}
          later={laterTimes.length > 0 ? <Later>{laterTimes}</Later> : null}
          whenNeeded={
            medicines.some(takesAsNeeded) ? (
              <WhenNeeded medicines={medicines} tagOf={tagOf} />
            ) : null
          }
          done={done.length > 0 ? <Done rows={done} /> : null}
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

function planFor(
  day: Today,
  now: string,
  person: ShownPerson | undefined,
  people: readonly ShownPerson[],
  personOf: (dose: Dose) => string | undefined,
  everyone: TodayPlan,
): TodayPlan {
  if (people.length === 0) return everyone;
  const plan = person
    ? todayPlan(
        dayWith(day, (dose) => personOf(dose) === person.id),
        now,
      )
    : everyone;
  const shown = (person ? [person] : people).map(({ id }) => id);
  return { ...plan, later: laterByPerson(plan.later, shown, personOf) };
}

function DueNowCards({
  people,
  rows,
  now,
  actions,
}: {
  people: readonly ShownPerson[];
  rows: readonly DoseRow[];
  now: string;
  actions: DoseActions;
}) {
  if (people.length === 0) return <DueNow rows={rows} now={now} actions={actions} />;
  return people.map((person) => (
    <DueNow
      key={person.id}
      person={person}
      rows={rows.filter(({ medicine }) => medicine.personId === person.id)}
      now={now}
      actions={actions}
    />
  ));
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
