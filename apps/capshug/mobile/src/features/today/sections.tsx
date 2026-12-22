import { useDosesWaiting } from "@capshug/client";
import { doseVerb, type Dose, type Medicine, type Today } from "@capshug/contracts";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import {
  Button,
  detailList,
  Icon,
  IconButton,
  Text,
  useClock,
  useLanguage,
  useWideScreen,
} from "../../ui/index.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { takesAsNeeded } from "../take-as-needed/eligible.ts";
import { useOpenTakeAsNeeded } from "../take-as-needed/open.ts";
import { canTakeTogether, type DoseActions, type DoseRow } from "./actions.ts";
import { wallTimeOf } from "./clock-time.ts";
import { DoseLine, Section } from "./dose-line.tsx";
import { isLateBy, type LaterGroup } from "./plan.ts";
import { doneText, doseFacts, dueTime, laterCount, spokenRow } from "./wording.ts";

function useOpenMedicine() {
  const router = useRouter();
  return (medicine: Medicine) => () => router.navigate(`/(tabs)/(today)/medicines/${medicine.id}`);
}

export function DueNow({
  rows,
  snoozed,
  now,
  timeZone,
  actions,
}: {
  rows: readonly DoseRow[];
  snoozed: { until: string; dose: Dose } | null;
  now: string;
  timeZone: Today["timeZone"];
  actions: DoseActions;
}) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const waiting = useDosesWaiting();
  const openMedicine = useOpenMedicine();
  if (rows.length === 0) return null;
  return (
    <Section
      title={t("today.dueNow", {
        context: doseVerb(...rows.map(({ medicine }) => medicine.form)),
      })}
    >
      {rows.map((row) => {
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
                time: clock.writeTime(wallTimeOf(snoozed.until, snoozed.dose, timeZone)),
              })}
            </Text>
          </View>
          {waiting.has(snoozed.dose.id) ? <Text variant="quiet">{t("today.willSync")}</Text> : null}
        </View>
      ) : null}
      <View className="flex-row flex-wrap gap-2 pt-2">
        <View className="grow">
          <Button kind="secondary" label={t("today.snooze")} onPress={() => actions.snooze(rows)} />
        </View>
        {canTakeTogether(rows, now) ? (
          <View className="grow">
            <Button
              kind="secondary"
              label={t("today.tookAll", {
                context: doseVerb(...rows.map(({ medicine }) => medicine.form)),
              })}
              onPress={() => actions.takeAll(rows)}
            />
          </View>
        ) : null}
      </View>
    </Section>
  );
}

export function Missed({ rows, actions }: { rows: readonly DoseRow[]; actions: DoseActions }) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const openMedicine = useOpenMedicine();
  if (rows.length === 0) return null;
  return (
    <Section
      title={t("today.missed", {
        context: doseVerb(...rows.map(({ medicine }) => medicine.form)),
      })}
    >
      {rows.map((row) => (
        <DoseLine
          key={row.dose.id}
          medicine={row.medicine}
          facts={doseFacts(t, locale, row.dose, row.medicine, dueTime(clock, row.dose))}
          onOpen={openMedicine(row.medicine)}
        >
          <IconButton
            icon="skip"
            tone="quiet"
            label={t("today.skipNamed", { name: spokenRow(row.medicine) })}
            onPress={() => actions.skip(row)}
          />
          <Button
            kind="secondary"
            size="compact"
            label={t("today.tookIt", { context: doseVerb(row.medicine.form) })}
            accessibilityLabel={t("today.tookItNamed", {
              name: spokenRow(row.medicine),
              context: doseVerb(row.medicine.form),
            })}
            onPress={() => actions.tookIt(row)}
          />
        </DoseLine>
      ))}
    </Section>
  );
}

export function Done({
  rows,
  timeZone,
}: {
  rows: readonly DoseRow[];
  timeZone: Today["timeZone"];
}) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const router = useRouter();
  const waiting = useDosesWaiting();
  const access = useTrackingAccess();
  if (rows.length === 0) return null;
  return (
    <Section title={t("today.done")}>
      {rows.map((row) => {
        const facts = doseFacts(
          t,
          locale,
          row.dose,
          row.medicine,
          doneText(t, clock, row.dose, row.medicine, timeZone),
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
            onPress={access.track(() => router.navigate(`/history/${date}/doses/${row.dose.id}`))}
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
  );
}

export function WhenNeeded({ medicines }: { medicines: readonly Medicine[] }) {
  const { t, locale } = useLanguage();
  const take = useOpenTakeAsNeeded();
  const openMedicine = useOpenMedicine();
  const whenNeeded = medicines
    .filter(takesAsNeeded)
    .sort((a, b) => a.name.localeCompare(b.name, locale, { sensitivity: "base" }));
  if (whenNeeded.length === 0) return null;
  return (
    <Section title={t("today.whenNeeded")}>
      {whenNeeded.map((medicine) => (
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
              name: spokenRow(medicine),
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
        label={t("today.skipNamed", { name: spokenRow(row.medicine) })}
        onPress={() => actions.skip(row)}
      />
      <Button
        kind={take}
        size="compact"
        label={t("today.take", { context: doseVerb(row.medicine.form) })}
        accessibilityLabel={t("today.takeNamed", {
          name: spokenRow(row.medicine),
          context: doseVerb(row.medicine.form),
        })}
        onPress={() => actions.take(row)}
      />
    </>
  );
}

export function Later({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const wide = useWideScreen();
  return wide ? <Section title={t("today.later")}>{children}</Section> : children;
}

export function LaterTime({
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
  const wide = useWideScreen();
  const Group = wide ? View : Section;
  const names = rows.map(({ medicine }) => medicine.name).join(", ");
  return (
    <Group>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${time}, ${count}`}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        className="min-h-12 flex-row items-center justify-between gap-3"
      >
        <Text variant="label">{time}</Text>
        <View className="min-w-0 flex-1 flex-row items-center justify-end gap-2">
          <View className="min-w-0 shrink">
            <Text variant="quiet" lines={1}>
              {wide && !open ? names : count}
            </Text>
          </View>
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
    </Group>
  );
}
