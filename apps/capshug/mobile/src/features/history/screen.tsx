import { useHistory, useIsOffline, useMedicines } from "@capshug/client";
import type { History, Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Choice,
  ColorDot,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  OfflineNote,
  Text,
  useClock,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import { useWhenSubscribed } from "../paywall/gate.ts";
import { Section } from "../today/dose-line.tsx";
import { DayBar } from "./day-bar.tsx";
import { loadProblem } from "./problems.ts";
import { Reports } from "./reports.tsx";
import { historyDoseText, refillText } from "./wording.ts";

type HistoryView = "days" | "reports";

export function HistoryScreen() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const today = useToday();
  const [view, setView] = useState<HistoryView>("days");
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked !== null && picked < today ? picked : today;
  function show(next: HistoryView) {
    if (next === "reports" && view !== "reports") {
      analytics.screenViewed({ screen: "reports", locale });
    }
    setView(next);
  }
  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3 px-4 pt-3 pb-10"
        contentInsetAdjustmentBehavior="automatic"
      >
        <Choice
          label={t("history.show")}
          fill
          options={[
            { value: "days", label: t("history.days") },
            { value: "reports", label: t("history.reports") },
          ]}
          value={view}
          onChange={show}
        />
        {view === "days" ? (
          <>
            <DayBar
              date={date}
              today={today}
              onChange={(day) => setPicked(day < today ? day : null)}
            />
            <HistoryDay date={date} />
          </>
        ) : (
          <Reports />
        )}
      </ScrollView>
    </View>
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
              detail={historyDoseText(t, locale, clock, dose, medicine)}
              onPress={whenSubscribed(() =>
                router.push(`/history/${history.date}/doses/${dose.id}`),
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
              detail={refillText(t, locale, refill, medicine)}
              onPress={whenSubscribed(() =>
                router.push(`/history/${history.date}/refills/${refill.id}`),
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
  detail,
  onPress,
}: {
  medicine: Medicine;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${medicine.name}, ${detail}`}
      onPress={onPress}
      className="min-h-14 flex-row items-center gap-3 py-1.5 active:opacity-70"
    >
      <ColorDot color={medicine.color} />
      <View className="flex-1 gap-0.5">
        <Text variant="label" lines={2}>
          {medicine.name}
        </Text>
        <Text variant="quiet">{detail}</Text>
      </View>
      <Icon name="next" tone="quiet" />
    </Pressable>
  );
}
