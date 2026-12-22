import { useHistory, useIsOffline } from "@capshug/client";
import type { History, Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, ScrollView, View, type ScrollViewInstance } from "react-native";
import {
  DoseName,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  MonthCalendar,
  OfflineNote,
  useClock,
  Text,
  useLanguage,
  usePageWidth,
  useToday,
  useWideScreen,
  DetailLines,
  detailList,
  type Details,
} from "../../ui/index.ts";
import { writeWeekday } from "../../ui/dates.ts";
import { TabHeader } from "../account/tab-header.tsx";
import { useTrackingAccess } from "../paywall/gate.ts";
import { useChosenPerson } from "../people/chosen.tsx";
import {
  belongsTo,
  useNamedMedicines,
  usePersonShown,
  useTopOnChange,
  type ShownPerson,
} from "../people/people.ts";
import { PersonTabs } from "../people/person-choice.tsx";
import { Section } from "../today/dose-line.tsx";
import { DayBar } from "./day-bar.tsx";
import { loadProblem } from "./problems.ts";
import { historyDoseFacts, refillText } from "./wording.ts";
import { spokenRow } from "../today/wording.ts";

export function HistoryScreen() {
  const { t, locale } = useLanguage();
  const today = useToday();
  const wide = useWideScreen();
  const width = usePageWidth();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked !== null && picked < today ? picked : today;
  const { data: medicines, people } = useNamedMedicines();
  const person = usePersonShown(people, medicines);
  const { choose: choosePerson } = useChosenPerson();
  const scroll = useRef<ScrollViewInstance>(null);
  useTopOnChange(person, (y) => scroll.current?.scrollTo({ y, animated: false }));
  const choose = (day: string) => setPicked(day < today ? day : null);
  return (
    <>
      <TabHeader />
      <ScrollView
        ref={scroll}
        className="flex-1 bg-background"
        contentContainerClassName={`${width} gap-3 pt-3 pb-10`}
        contentInsetAdjustmentBehavior="automatic"
        scrollToOverflowEnabled
      >
        <PersonTabs people={people} person={person} onChange={choosePerson} />
        {wide ? (
          <View className="flex-row items-start gap-4">
            <View className="w-[360px] rounded-2xl border border-border bg-card px-3 py-2">
              <MonthCalendar
                label={t("history.day")}
                value={date}
                latest={today}
                onChange={choose}
              />
            </View>
            <View className="min-w-0 flex-1 gap-3">
              <Text variant="heading">{writeWeekday(date, locale)}</Text>
              <HistoryDay date={date} person={person} />
            </View>
          </View>
        ) : (
          <>
            <DayBar date={date} today={today} onChange={choose} />
            <HistoryDay date={date} person={person} />
          </>
        )}
      </ScrollView>
    </>
  );
}

function HistoryDay({ date, person }: { date: string; person: ShownPerson | undefined }) {
  const { t } = useLanguage();
  const history = useHistory(date);
  const medicines = useNamedMedicines();
  const offline = useIsOffline();
  if ((history.isPending || medicines.isPending) && offline) {
    return <EmptyState title={t("history.notSaved")} />;
  }
  if (history.isPending || medicines.isPending) return <Loading label={t("history.title")} />;
  if (!history.data || !medicines.data) {
    return (
      <ErrorState
        title={loadProblem(t, history.error ?? medicines.error)}
        retryLabel={t("app.retry")}
        onRetry={() => {
          if (history.isError) void history.refetch();
          if (medicines.isError) medicines.refetch();
        }}
      />
    );
  }
  return (
    <DayRecords
      history={history.data}
      medicines={belongsTo(medicines.data, person)}
      offline={offline}
    />
  );
}

function DayRecords({
  history,
  medicines,
  offline,
}: {
  history: History;
  medicines: readonly Medicine[];
  offline: boolean;
}) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const router = useRouter();
  const access = useTrackingAccess();
  const byId = new Map(medicines.map((medicine) => [medicine.id, medicine]));
  const doses = history.doses.flatMap((dose) => {
    const medicine = byId.get(dose.medicineId);
    return medicine ? [{ dose, medicine }] : [];
  });
  const refills = history.refills.flatMap((refill) => {
    const medicine = byId.get(refill.medicineId);
    return medicine ? [{ refill, medicine }] : [];
  });
  return (
    <>
      {offline ? <OfflineNote>{t("history.offline")}</OfflineNote> : null}
      {doses.length === 0 && refills.length === 0 ? (
        <EmptyState title={t("history.empty")} />
      ) : null}
      {doses.length > 0 ? (
        <Section title={t("history.doses")}>
          {doses.map(({ dose, medicine }) => (
            <RecordLine
              key={dose.id}
              medicine={medicine}
              facts={historyDoseFacts(t, locale, clock, dose, medicine)}
              onPress={access.track(() =>
                router.navigate(`/history/${history.date}/doses/${dose.id}`),
              )}
            />
          ))}
        </Section>
      ) : null}
      {refills.length > 0 ? (
        <Section title={t("history.refills")}>
          {refills.map(({ refill, medicine }) => (
            <RecordLine
              key={refill.id}
              medicine={medicine}
              facts={{ text: refillText(t, locale, refill, medicine) }}
              onPress={access.paid(() =>
                router.navigate(`/history/${history.date}/refills/${refill.id}`),
              )}
            />
          ))}
        </Section>
      ) : null}
    </>
  );
}

function RecordLine({
  medicine,
  facts,
  onPress,
}: {
  medicine: Medicine;
  facts: Details;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spokenRow(medicine, detailList(facts))}
      onPress={onPress}
      className="min-h-14 flex-row items-center gap-3 py-1.5 active:opacity-70"
    >
      <View className="flex-1 gap-0.5">
        <DoseName name={medicine.name} strength={medicine.strength} />
        <DetailLines details={facts} />
      </View>
      <Icon name="next" tone="quiet" />
    </Pressable>
  );
}
