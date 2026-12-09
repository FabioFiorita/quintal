import { useHistory, useIsOffline, useMedicines } from "@capshug/client";
import type { History, Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import {
  DoseName,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  OfflineNote,
  readableWidth,
  useClock,
  useLanguage,
  useToday,
  DetailLines,
  detailList,
  type Details,
} from "../../ui/index.ts";
import { TabHeader } from "../account/tab-header.tsx";
import { useWhenSubscribed } from "../paywall/gate.ts";
import { Section } from "../today/dose-line.tsx";
import { DayBar } from "./day-bar.tsx";
import { loadProblem } from "./problems.ts";
import { historyDoseFacts, refillText } from "./wording.ts";
import { spokenRow } from "../today/wording.ts";

export function HistoryScreen() {
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked !== null && picked < today ? picked : today;
  return (
    <>
      <TabHeader />
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName={`${readableWidth} gap-3 px-4 pt-3 pb-10`}
        contentInsetAdjustmentBehavior="automatic"
      >
        <DayBar date={date} today={today} onChange={(day) => setPicked(day < today ? day : null)} />
        <HistoryDay date={date} />
      </ScrollView>
    </>
  );
}

function HistoryDay({ date }: { date: string }) {
  const { t } = useLanguage();
  const history = useHistory(date);
  const medicines = useMedicines();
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
          if (medicines.isError) void medicines.refetch();
        }}
      />
    );
  }
  return <DayRecords history={history.data} medicines={medicines.data} offline={offline} />;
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
  const whenSubscribed = useWhenSubscribed();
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
              onPress={whenSubscribed(() =>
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
              onPress={whenSubscribed(() =>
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
