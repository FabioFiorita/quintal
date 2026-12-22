import { useIsOffline, useMedicineActivity, useMedicineInfo, useReport } from "@capshug/client";
import { doseVerb, isRunningLow, type Medicine } from "@capshug/contracts";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import {
  Button,
  ErrorState,
  Icon,
  IconButton,
  Loading,
  OfflineNote,
  Text,
  TwoColumns,
  useClock,
  useLanguage,
  usePageWidth,
  useToday,
  useWideScreen,
  DetailLines,
  detailList,
  type Details,
} from "../../ui/index.ts";
import { localDate, writeDay } from "../../ui/dates.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { CountsFrom, OverTime, Outcomes, Spending } from "../reports/screen.tsx";
import { doseStatusText, refillText } from "../history/wording.ts";
import { formatDay } from "../medicines/course.ts";
import { ActionsSheet } from "../medicines/actions-sheet.tsx";
import { useMedicineActions, type MedicineActions } from "../medicines/actions.ts";
import { StockSummary } from "../medicines/medicine-pack.tsx";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { takesAsNeeded } from "../take-as-needed/eligible.ts";
import { useOpenTakeAsNeeded } from "../take-as-needed/open.ts";
import { scheduleText, statusText, stockWords } from "../medicines/wording.ts";
import { Section } from "../today/dose-line.tsx";
import { doseFacts } from "../today/wording.ts";

export function MedicinePageScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  const actions = useMedicineActions();
  return (
    <WithMedicine medicineId={medicineId} title={t("medicines.title")}>
      {(medicine) => <MedicinePage medicine={medicine} actions={actions} />}
    </WithMedicine>
  );
}

function MedicinePage({ medicine, actions }: { medicine: Medicine; actions: MedicineActions }) {
  const { t } = useLanguage();
  const router = useRouter();
  const offline = useIsOffline();
  const [acting, setActing] = useState(false);
  const wide = useWideScreen();
  const width = usePageWidth();
  const notes = medicine.notes.trim();
  const about = (
    <>
      <Summary medicine={medicine} actions={actions} />
      <Schedules medicine={medicine} />
      {notes ? (
        <Section title={t("medicinePage.notes")}>
          <Text selectable>{notes}</Text>
        </Section>
      ) : null}
      <RecentActivity medicine={medicine} />
      <Learn medicineId={medicine.id} />
    </>
  );
  const charts = <Charts medicineId={medicine.id} />;
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconButton
              icon="more"
              label={t("medicines.actions", { name: medicine.name })}
              onPress={() => setActing(true)}
            />
          ),
        }}
      />
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName={`${width} gap-3 pt-3 pb-10`}
        contentInsetAdjustmentBehavior="automatic"
      >
        {offline ? <OfflineNote>{t("medicines.offline")}</OfflineNote> : null}
        {wide ? (
          <TwoColumns left={about} right={charts} />
        ) : (
          <>
            {about}
            {charts}
          </>
        )}
      </ScrollView>
      {acting ? (
        <ActionsSheet
          medicine={medicine}
          actions={actions}
          offersRefill={false}
          onClose={() => setActing(false)}
          onGone={() => router.back()}
        />
      ) : null}
    </>
  );
}

function Summary({ medicine, actions }: { medicine: Medicine; actions: MedicineActions }) {
  const { t, locale } = useLanguage();
  const { uses24hourClock } = useClock();
  const today = useToday();
  const info = useMedicineInfo(medicine.id);
  const takeAsNeeded = useOpenTakeAsNeeded();
  const ingredient = medicine.activeIngredient ?? info.data?.activeIngredient ?? null;
  const low = isRunningLow(medicine);
  const status = statusText(t, locale, uses24hourClock, medicine, today);
  const quiet = medicine.status !== "active" || medicine.finished;
  return (
    <Section>
      <View className="gap-0.5">
        <Text variant="name" selectable>
          {medicine.name}
        </Text>
        {medicine.strength ? <Text variant="quiet">{medicine.strength}</Text> : null}
        <Text variant="quiet">{t(`form.${medicine.form}`)}</Text>
        {ingredient ? (
          <Text variant="quiet">{t("medicinePage.ingredient", { ingredient })}</Text>
        ) : null}
      </View>
      <View className="gap-3 pt-3">
        <StockSummary
          medicine={medicine}
          stock={stockWords(t, locale, medicine)}
          status={status}
          quiet={quiet}
        />
        {takesAsNeeded(medicine) ? (
          <Button
            label={t("today.take", { context: doseVerb(medicine.form) })}
            kind={low ? "secondary" : "primary"}
            accessibilityLabel={t("today.takeNamed", {
              name: medicine.name,
              context: doseVerb(medicine.form),
            })}
            onPress={() => takeAsNeeded(medicine)}
          />
        ) : null}
        {medicine.status === "archived" ? null : (
          <Button
            label={t("medicines.refill")}
            kind={low ? "primary" : "secondary"}
            onPress={() => actions.refill(medicine)}
          />
        )}
      </View>
    </Section>
  );
}

function Schedules({ medicine }: { medicine: Medicine }) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  return (
    <Section title={t("medicinePage.schedules")}>
      {medicine.schedules.map((schedule) => (
        <Text key={schedule.id}>
          {scheduleText(t, locale, clock.writeTime, schedule, medicine)}
        </Text>
      ))}
      <Text variant="quiet">{t("medicinePage.alert", { kind: t(`alert.${medicine.alert}`) })}</Text>
    </Section>
  );
}

function RecentActivity({ medicine }: { medicine: Medicine }) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const router = useRouter();
  const access = useTrackingAccess();
  const activity = useMedicineActivity(medicine.id);
  const offline = useIsOffline();
  if (activity.isPending && offline) {
    return <Text variant="quiet">{t("medicinePage.recentNotSaved")}</Text>;
  }
  if (activity.isPending) return null;
  if (!activity.data) {
    return (
      <ErrorState
        title={t("medicinePage.recentDidntLoad")}
        retryLabel={t("app.retry")}
        onRetry={() => void activity.refetch()}
      />
    );
  }
  const { doses, refills, pauses } = activity.data;
  return (
    <>
      {doses.length > 0 ? (
        <Section title={t("medicinePage.recentDoses")}>
          {doses.map((dose) => {
            const date = dose.localDue.slice(0, 10);
            return (
              <RecentLine
                key={dose.id}
                day={formatDay(date, locale)}
                facts={doseFacts(
                  t,
                  locale,
                  dose,
                  medicine,
                  doseStatusText(t, clock, dose, medicine),
                )}
                onPress={access.track(() => router.navigate(`/history/${date}/doses/${dose.id}`))}
              />
            );
          })}
        </Section>
      ) : null}
      {refills.length > 0 ? (
        <Section title={t("medicinePage.recentRefills")}>
          {refills.map((refill) => {
            const date = localDate(Date.parse(refill.occurredAt));
            return (
              <RecentLine
                key={refill.id}
                day={formatDay(date, locale)}
                facts={{ text: refillText(t, locale, refill, medicine) }}
                onPress={access.paid(() =>
                  router.navigate(`/history/${date}/refills/${refill.id}`),
                )}
              />
            );
          })}
        </Section>
      ) : null}
      {pauses.length > 0 ? (
        <Section title={t("medicinePage.pastPauses")}>
          {pauses.map(({ startsAt, endsAt }) => {
            const from = writeDay(localDate(Date.parse(startsAt)), locale);
            const to = writeDay(localDate(Date.parse(endsAt)), locale);
            return (
              <Text key={startsAt}>{from === to ? from : t("reports.range", { from, to })}</Text>
            );
          })}
        </Section>
      ) : null}
    </>
  );
}

function RecentLine({ day, facts, onPress }: { day: string; facts: Details; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[day, ...detailList(facts)].join(", ")}
      onPress={onPress}
      className="min-h-12 flex-row items-center gap-3 py-1.5 active:opacity-70"
    >
      <View className="flex-1 gap-0.5">
        <Text variant="label">{day}</Text>
        <DetailLines details={facts} />
      </View>
      <Icon name="next" tone="quiet" />
    </Pressable>
  );
}

function Learn({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  const leafletUrl = useMedicineInfo(medicineId).data?.leafletUrl;
  if (!leafletUrl) return null;
  return (
    <Section title={t("medicinePage.learn")}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={t("medicinePage.leaflet")}
        onPress={() => void Linking.openURL(leafletUrl)}
        className="min-h-12 flex-row items-center gap-3 active:opacity-70"
      >
        <View className="flex-1">
          <Text variant="label">{t("medicinePage.leaflet")}</Text>
        </View>
        <Icon name="next" tone="quiet" />
      </Pressable>
    </Section>
  );
}

function Charts({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  const report = useReport({ period: "month", medicineId });
  const offline = useIsOffline();
  const heading = <Text variant="heading">{t("medicinePage.lastDays")}</Text>;
  if (report.isPending && offline) {
    return (
      <View className="gap-1 pt-2">
        {heading}
        <Text variant="quiet">{t("reports.notSaved")}</Text>
      </View>
    );
  }
  if (report.isPending) return <Loading label={t("medicinePage.lastDays")} />;
  if (!report.data) {
    return (
      <ErrorState
        title={t("reports.didntLoad")}
        retryLabel={t("app.retry")}
        onRetry={() => void report.refetch()}
      />
    );
  }
  const { outcomes, spending, streakDays } = report.data;
  const empty = outcomes.total === 0 && outcomes.asNeeded === 0 && spending.length === 0;
  return (
    <>
      {streakDays > 0 ? (
        <View className="gap-1 pt-2">
          <Text variant="heading">{t("medicinePage.currentStreak")}</Text>
          <Text variant="quiet">
            {streakDays === 1
              ? t("medicinePage.streakOne")
              : t("medicinePage.streakMany", { days: streakDays })}
          </Text>
        </View>
      ) : null}
      <View className="gap-1 pt-2">
        {heading}
        <CountsFrom report={report.data} />
        {empty ? <Text variant="quiet">{t("reports.empty")}</Text> : null}
      </View>
      <Outcomes report={report.data} />
      <OverTime report={report.data} />
      <Spending report={report.data} />
    </>
  );
}
