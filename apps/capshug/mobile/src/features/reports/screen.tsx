import { useTrackingAccess } from "../paywall/gate.ts";
import { useIsOffline, useMedicines, useReport, useReportPdf } from "@capshug/client";
import {
  doseVerb,
  reportPeriods,
  type Report,
  type ReportPeriod,
  type ReportQuery,
} from "@capshug/contracts";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Button,
  Choice,
  Columns,
  Donut,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  OfflineNote,
  readableWidth,
  Sheet,
  SheetOption,
  StackedBar,
  Swatch,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { formatPrice } from "../medicines/amounts.ts";
import { Section } from "../today/dose-line.tsx";
import { TabHeader } from "../account/tab-header.tsx";
import { Achievements } from "./achievements.tsx";
import { YourRhythm } from "./rhythm.tsx";
import {
  asNeededText,
  bucketText,
  calendarDay,
  dosesText,
  edgeText,
  outcomeKinds,
  outcomeLabel,
  outcomeParts,
  outcomesText,
  periodLabels,
} from "./wording.ts";

export function ReportsScreen() {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  const [view, setView] = useState<"rhythm" | "report">("rhythm");
  const medicines = useMedicines();
  const [period, setPeriod] = useState<ReportPeriod>("week");
  const [chosen, setChosen] = useState<string | null>(null);
  const choices = (medicines.data ?? []).filter((medicine) => medicine.status !== "archived");
  const medicine = choices.find((entry) => entry.id === chosen);
  const query: ReportQuery = medicine ? { period, medicineId: medicine.id } : { period };
  return (
    <>
      <TabHeader />
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName={`${readableWidth} gap-3 px-4 pt-3 pb-10`}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Choice
          label={t("reports.title")}
          fill
          options={[
            { value: "rhythm", label: t("rhythm.title") },
            { value: "report", label: t("reports.report") },
          ]}
          value={view}
          onChange={(next) => {
            haptics.tap("select");
            setView(next);
          }}
        />
        {view === "rhythm" ? (
          <>
            <YourRhythm />
            <Achievements />
          </>
        ) : (
          <>
            <Choice
              label={t("reports.period")}
              fill
              options={reportPeriods.map((value) => ({ value, label: t(periodLabels[value]) }))}
              value={period}
              onChange={(next) => {
                haptics.tap("select");
                setPeriod(next);
              }}
            />
            {choices.length > 1 ? (
              <MedicineFilter
                choices={choices}
                chosen={medicine?.id ?? null}
                chosenName={medicine?.name ?? null}
                onChange={setChosen}
              />
            ) : null}
            <ReportBody query={query} />
          </>
        )}
      </ScrollView>
    </>
  );
}

function MedicineFilter({
  choices,
  chosen,
  chosenName,
  onChange,
}: {
  choices: readonly { id: string; name: string }[];
  chosen: string | null;
  chosenName: string | null;
  onChange: (medicineId: string | null) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const shown = chosenName ?? t("reports.allMedicines");
  function choose(medicineId: string | null) {
    setOpen(false);
    onChange(medicineId);
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("reports.medicine")}, ${shown}`}
        onPress={() => setOpen(true)}
        className="min-h-12 flex-row items-center gap-3 rounded-2xl border border-border bg-input/30 px-4 active:bg-muted"
      >
        <View className="flex-1">
          <Text variant="label" lines={1}>
            {shown}
          </Text>
        </View>
        <Icon name="next" tone="quiet" />
      </Pressable>
      <Sheet
        open={open}
        title={t("reports.medicine")}
        closeLabel={t("medicines.close")}
        onClose={() => setOpen(false)}
      >
        <SheetOption
          label={t("reports.allMedicines")}
          selected={chosen === null}
          onPress={() => choose(null)}
        />
        {choices.map((choice) => (
          <SheetOption
            key={choice.id}
            label={choice.name}
            selected={chosen === choice.id}
            onPress={() => choose(choice.id)}
          />
        ))}
      </Sheet>
    </>
  );
}

function ReportBody({ query }: { query: ReportQuery }) {
  const { t } = useLanguage();
  const report = useReport(query);
  const offline = useIsOffline();
  if (report.isPending && offline) return <EmptyState title={t("reports.notSaved")} />;
  if (report.isPending) return <Loading label={t("reports.title")} />;
  if (!report.data) {
    return (
      <ErrorState
        title={t("reports.didntLoad")}
        retryLabel={t("app.retry")}
        onRetry={() => void report.refetch()}
      />
    );
  }
  const { outcomes, spending } = report.data;
  const empty = outcomes.total === 0 && outcomes.asNeeded === 0 && spending.length === 0;
  return (
    <>
      {offline ? <OfflineNote>{t("reports.offline")}</OfflineNote> : null}
      <CountsFrom report={report.data} />
      {empty ? (
        <EmptyState title={t("reports.empty")} />
      ) : (
        <>
          <ShareReport query={query} offline={offline} />
          <Outcomes report={report.data} />
          <ByMedicine report={report.data} />
          <OverTime report={report.data} />
          <Spending report={report.data} />
        </>
      )}
    </>
  );
}

function ShareReport({ query, offline }: { query: ReportQuery; offline: boolean }) {
  const { t, locale } = useLanguage();
  const { sharing, analytics } = useIntegrations();
  const pdf = useReportPdf();
  const { generate } = useTrackingAccess();
  const [problem, setProblem] = useState<string | null>(null);

  async function share() {
    setProblem(null);
    if (offline) {
      setProblem(t("reports.shareOffline"));
      return;
    }
    try {
      const bytes = await pdf.mutateAsync({ ...query, language: locale });
      await sharing.share({
        name: `${t("reportPdf.fileName")}.pdf`,
        type: "application/pdf",
        bytes,
      });
      analytics.reportShared({ period: query.period, narrowed: query.medicineId !== undefined });
    } catch {
      setProblem(t("reports.shareFailed"));
    }
  }

  return (
    <View className="gap-2">
      <Button
        kind="secondary"
        label={t("reports.share")}
        loading={pdf.isPending}
        onPress={generate(() => void share())}
      />
      {problem === null ? null : <Text variant="error">{problem}</Text>}
    </View>
  );
}

function scheduledVerb(report: Report) {
  return doseVerb(...report.byMedicine.filter(({ total }) => total > 0).map(({ form }) => form));
}

export function CountsFrom({ report }: { report: Report }) {
  const { t, locale } = useLanguage();
  if (report.countsFrom === null) return null;
  return (
    <Text variant="quiet">
      {t("reports.countsFrom", { from: calendarDay(locale, report.countsFrom) })}
    </Text>
  );
}

export function Outcomes({ report }: { report: Report }) {
  const { t } = useLanguage();
  const { outcomes } = report;
  const verb = scheduledVerb(report);
  if (outcomes.total === 0 && outcomes.asNeeded === 0) return null;
  return (
    <Section title={t("reports.doses")}>
      {outcomes.total > 0 ? (
        <View className="flex-row items-center gap-5 py-2">
          <Donut
            parts={outcomeParts(outcomes)}
            label={`${outcomesText(t, outcomes, verb)}. ${t("reports.onTimePercent", { percent: outcomes.onTimePercent ?? 0 })}`}
          >
            <Text variant="title">{`${outcomes.onTimePercent ?? 0}%`}</Text>
            <Text variant="quiet">{t("reports.onTimeShare")}</Text>
          </Donut>
          <View className="flex-1 gap-2">
            {outcomeKinds.map((kind) => (
              <View key={kind.key} className="flex-row items-center gap-2">
                <Swatch tone={kind.tone} />
                <View className="flex-1">
                  <Text variant="quiet">{outcomeLabel(t, kind.key, verb)}</Text>
                </View>
                <Text variant="amount">{outcomes[kind.key]}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {outcomes.asNeeded > 0 ? (
        <Text variant="quiet">
          {asNeededText(
            t,
            outcomes.asNeeded,
            doseVerb(
              ...report.byMedicine.filter(({ asNeeded }) => asNeeded > 0).map(({ form }) => form),
            ),
          )}
        </Text>
      ) : null}
    </Section>
  );
}

function ByMedicine({ report }: { report: Report }) {
  const { t } = useLanguage();
  const taken = report.byMedicine.filter((entry) => entry.total + entry.asNeeded > 0);
  if (taken.length === 0) return null;
  const most = Math.max(...taken.map((entry) => entry.total));
  return (
    <Section title={t("reports.byMedicine")}>
      {taken.map((entry) => (
        <View key={entry.medicineId} className="gap-1.5 py-2">
          <View className="flex-row items-center gap-2">
            <View className="flex-1">
              <Text variant="name" lines={2}>
                {entry.name}
              </Text>
            </View>
            {entry.onTimePercent === null ? null : (
              <Text variant="quiet">
                {t("reports.onTimePercent", { percent: entry.onTimePercent })}
              </Text>
            )}
          </View>
          <View className="gap-0.5">
            <Text variant="quiet">{dosesText(t, entry.total)}</Text>
            {entry.asNeeded > 0 ? (
              <Text variant="quiet">{asNeededText(t, entry.asNeeded, doseVerb(entry.form))}</Text>
            ) : null}
          </View>
          {entry.total > 0 ? (
            <StackedBar
              parts={outcomeParts(entry)}
              of={most}
              label={`${entry.name}: ${outcomesText(t, entry, doseVerb(entry.form))}`}
            />
          ) : null}
        </View>
      ))}
    </Section>
  );
}

export function OverTime({ report }: { report: Report }) {
  const { t, locale } = useLanguage();
  if (report.outcomes.total === 0) return null;
  const verb = scheduledVerb(report);
  return (
    <Section title={t("reports.overTime")}>
      <View className="pt-2">
        <Columns
          columns={report.timeline.map((bucket) => ({
            key: bucket.startDate,
            label: t("reports.when", {
              when: bucketText(t, locale, report.period, bucket),
              what: outcomesText(t, bucket, verb),
            }),
            parts: outcomeParts(bucket),
          }))}
          {...edgeText(locale, report.period, report.timeline)}
        />
      </View>
    </Section>
  );
}

export function Spending({ report }: { report: Report }) {
  const { t, locale } = useLanguage();
  if (report.spending.length === 0) return null;
  const names = new Map(report.byMedicine.map((entry) => [entry.medicineId, entry.name]));
  return (
    <Section title={t("reports.spending")}>
      {report.spending.map((money) => {
        const price = (cents: number) => formatPrice(cents, money.currency, locale);
        const most = Math.max(...money.byMedicine.map((entry) => entry.totalCents));
        const byMedicine = report.medicineId === null ? money.byMedicine : [];
        return (
          <View key={money.currency} className="gap-3 py-2">
            <Text variant="title">{price(money.totalCents)}</Text>
            {byMedicine.map((entry) => {
              const name = names.get(entry.medicineId) ?? "";
              return (
                <View key={entry.medicineId} className="gap-1.5">
                  <View className="flex-row items-center gap-3">
                    <View className="flex-1">
                      <Text variant="label" lines={2}>
                        {name}
                      </Text>
                    </View>
                    <Text variant="amount">{price(entry.totalCents)}</Text>
                  </View>
                  <StackedBar
                    parts={[{ value: entry.totalCents, tone: "primary" }]}
                    of={most}
                    label={`${name}: ${price(entry.totalCents)}`}
                  />
                </View>
              );
            })}
            <View className="pt-2">
              <Columns
                columns={money.timeline.map((bucket) => ({
                  key: bucket.startDate,
                  label: t("reports.when", {
                    when: bucketText(t, locale, report.period, bucket),
                    what: price(bucket.totalCents),
                  }),
                  parts: [{ value: bucket.totalCents, tone: "primary" }],
                }))}
                {...edgeText(locale, report.period, money.timeline)}
              />
            </View>
          </View>
        );
      })}
    </Section>
  );
}
