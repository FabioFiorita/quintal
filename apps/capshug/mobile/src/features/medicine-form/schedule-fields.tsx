import {
  limits,
  repeatUnits,
  scheduleKinds,
  type DoseUnit,
  type DoseVerb,
} from "@capshug/contracts";
import { View } from "react-native";
import {
  Button,
  Choice,
  DateField,
  IconButton,
  MultiChoice,
  SwitchRow,
  Text,
  TextField,
  TimeField,
  useLanguage,
} from "../../ui/index.ts";
import { doseLabel } from "../medicines/wording.ts";
import { fieldOf, newDoseTime, type DoseTimeDraft, type ScheduleDraft } from "./draft.ts";

export type ProblemText = (field: string) => string | undefined;

const weekdays = ["1", "2", "3", "4", "5", "6", "7"] as const;

function weekdayName(day: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(
    Date.UTC(2024, 0, Number(day)),
  );
}

export function DoseRows({
  number,
  times,
  unit,
  problem,
  onChange,
  newKey,
}: {
  number: number;
  times: readonly DoseTimeDraft[];
  unit: DoseUnit;
  problem: ProblemText;
  onChange: (times: DoseTimeDraft[]) => void;
  newKey: () => string;
}) {
  const { t } = useLanguage();
  const index = number - 1;
  const change = (row: number, changes: Partial<DoseTimeDraft>) =>
    onChange(times.map((dose, at) => (at === row ? { ...dose, ...changes } : dose)));
  return (
    <View className="gap-2">
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Text variant="label">{t("schedule.time")}</Text>
        </View>
        <View className="flex-1">
          <Text variant="label">{doseLabel(t, unit)}</Text>
        </View>
        {times.length > 1 ? <View className="w-10" /> : null}
      </View>
      {times.map((dose, row) => (
        <View key={dose.key} className="gap-1">
          <View className="flex-row items-start gap-3">
            <View className="flex-1">
              <TimeField
                label={t("schedule.timeNumber", { number: row + 1 })}
                hideLabel
                value={dose.time}
                onChange={(time) => change(row, { time })}
                error={problem(fieldOf.time(index, row))}
              />
            </View>
            <View className="flex-1">
              <TextField
                label={t("schedule.doseNumber", { number: row + 1 })}
                hideLabel
                value={dose.amount}
                onChange={(amount) => change(row, { amount })}
                keyboard="decimal"
                error={problem(fieldOf.dose(index, row))}
              />
            </View>
            {times.length > 1 ? (
              <View className="min-h-12 justify-center">
                <IconButton
                  icon="close"
                  label={t("schedule.removeTime", { number: row + 1 })}
                  onPress={() => onChange(times.filter((_, at) => at !== row))}
                />
              </View>
            ) : null}
          </View>
        </View>
      ))}
      {problem(fieldOf.schedule(index, "times")) ? (
        <Text variant="error">{problem(fieldOf.schedule(index, "times"))}</Text>
      ) : null}
      {times.length < limits.timesPerSchedule && times.every(({ time }) => time !== null) ? (
        <Button
          kind="secondary"
          label={t("schedule.addTime")}
          onPress={() => onChange([...times, newDoseTime(newKey(), times)])}
        />
      ) : null}
    </View>
  );
}

export function WeekdayPicker({
  weekdays: picked,
  onChange,
}: {
  weekdays: readonly number[];
  onChange: (weekdays: number[]) => void;
}) {
  const { t, locale } = useLanguage();
  return (
    <View className="gap-1.5">
      <Text variant="label">{t("schedule.weekdays")}</Text>
      <MultiChoice
        label={t("schedule.weekdays")}
        value={picked.map(String)}
        onChange={(days) => onChange(days.map(Number))}
        options={weekdays.map((day) => ({ value: day, label: weekdayName(day, locale) }))}
      />
      {picked.length === 0 ? <Text variant="quiet">{t("schedule.weekdaysHint")}</Text> : null}
    </View>
  );
}

export function IntervalFields({
  number,
  schedule,
  unit,
  problem,
  onChange,
}: {
  number: number;
  schedule: ScheduleDraft;
  unit: DoseUnit;
  problem: ProblemText;
  onChange: (changes: Partial<ScheduleDraft>) => void;
}) {
  const { t } = useLanguage();
  const first = schedule.times[0];
  return (
    <>
      <TextField
        label={schedule.kind === "after_last" ? t("schedule.hoursAfter") : t("schedule.everyHours")}
        value={schedule.everyHours}
        onChange={(everyHours) => onChange({ everyHours })}
        keyboard="number"
        error={problem(fieldOf.schedule(number - 1, "everyHours"))}
      />
      {first ? (
        <View className="flex-row items-start gap-3">
          <View className="flex-1">
            <TimeField
              label={t("schedule.firstDose")}
              error={problem(fieldOf.time(number - 1, 0))}
              value={first.time}
              onChange={(time) =>
                onChange({ times: [{ ...first, time }, ...schedule.times.slice(1)] })
              }
            />
          </View>
          <View className="flex-1">
            <TextField
              label={doseLabel(t, unit)}
              value={first.amount}
              onChange={(amount) =>
                onChange({ times: [{ ...first, amount }, ...schedule.times.slice(1)] })
              }
              keyboard="decimal"
              error={problem(fieldOf.dose(number - 1, 0))}
            />
          </View>
        </View>
      ) : null}
    </>
  );
}

function Repeat({
  number,
  schedule,
  verb,
  problem,
  onChange,
}: {
  number: number;
  schedule: ScheduleDraft;
  verb: DoseVerb;
  problem: ProblemText;
  onChange: (changes: Partial<ScheduleDraft>) => void;
}) {
  const { t } = useLanguage();
  const field = (name: string) => fieldOf.schedule(number - 1, name);
  const plural = schedule.every.trim() !== "1";
  const unitWords = {
    day: plural ? t("schedule.days") : t("schedule.day"),
    week: plural ? t("schedule.weeks") : t("schedule.week"),
    month: plural ? t("schedule.months") : t("schedule.month"),
    year: plural ? t("schedule.years") : t("schedule.year"),
  };
  const daily = schedule.unit === "day" && schedule.every.trim() === "1";
  return (
    <View className="gap-3">
      <Text variant="label">{t("schedule.every")}</Text>
      <View className="w-24">
        <TextField
          label={t("schedule.every")}
          hideLabel
          value={schedule.every}
          onChange={(every) => onChange({ every })}
          keyboard="number"
        />
      </View>
      <Choice
        label={t("schedule.every")}
        value={schedule.unit}
        onChange={(unit) => onChange({ unit })}
        options={repeatUnits.map((unit) => ({ value: unit, label: unitWords[unit] }))}
        fill
      />
      {problem(field("every")) ? <Text variant="error">{problem(field("every"))}</Text> : null}
      {schedule.unit === "week" ? (
        <WeekdayPicker
          weekdays={schedule.weekdays}
          onChange={(picked) => onChange({ weekdays: picked })}
        />
      ) : null}
      {daily ? (
        <>
          <SwitchRow
            label={t("schedule.breaks")}
            value={schedule.breaks}
            onChange={(breaks) => onChange({ breaks })}
          />
          {schedule.breaks ? (
            <View className="flex-row gap-3">
              <View className="flex-1">
                <TextField
                  label={t("schedule.daysOn", { context: verb })}
                  value={schedule.daysOn}
                  onChange={(daysOn) => onChange({ daysOn })}
                  keyboard="number"
                  error={problem(field("daysOn"))}
                />
              </View>
              <View className="flex-1">
                <TextField
                  label={t("schedule.daysOff")}
                  value={schedule.daysOff}
                  onChange={(daysOff) => onChange({ daysOff })}
                  keyboard="number"
                  error={problem(field("daysOff"))}
                />
              </View>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

export function ScheduleBlock({
  number,
  schedule,
  unit,
  verb,
  problem,
  onChange,
  onRemove,
  newKey,
}: {
  number: number;
  schedule: ScheduleDraft;
  unit: DoseUnit;
  verb: DoseVerb;
  problem: ProblemText;
  onChange: (schedule: ScheduleDraft) => void;
  onRemove?: () => void;
  newKey: () => string;
}) {
  const { t } = useLanguage();
  const field = (name: string) => fieldOf.schedule(number - 1, name);
  const set = (changes: Partial<ScheduleDraft>) => onChange({ ...schedule, ...changes });
  return (
    <View className="gap-4 rounded-2xl border border-border bg-card p-4">
      {onRemove ? (
        <View className="flex-row items-center justify-between">
          <Text variant="label">{t("schedule.title", { number })}</Text>
          <IconButton icon="close" label={t("schedule.remove", { number })} onPress={onRemove} />
        </View>
      ) : null}
      <Choice
        label={t("schedule.kind")}
        value={schedule.kind}
        onChange={(kind) => set({ kind })}
        options={scheduleKinds.map((kind) => ({ value: kind, label: t(`schedule.kind.${kind}`) }))}
      />
      {schedule.kind === "times" ? (
        <>
          <DoseRows
            number={number}
            times={schedule.times}
            unit={unit}
            problem={problem}
            onChange={(times) => set({ times })}
            newKey={newKey}
          />
          <Repeat
            number={number}
            schedule={schedule}
            verb={verb}
            problem={problem}
            onChange={set}
          />
        </>
      ) : null}
      {schedule.kind === "interval" || schedule.kind === "after_last" ? (
        <IntervalFields
          number={number}
          schedule={schedule}
          unit={unit}
          problem={problem}
          onChange={set}
        />
      ) : null}
      {schedule.kind === "as_needed" ? (
        <Text variant="quiet">{t("schedule.asNeededHint")}</Text>
      ) : null}
      <DateField
        label={t("schedule.startsOn")}
        value={schedule.startsOn}
        onChange={(startsOn) => set({ startsOn })}
        error={problem(field("startsOn"))}
      />
      <TextField
        label={t("schedule.label")}
        value={schedule.label}
        onChange={(label) => set({ label })}
        placeholder={t("schedule.labelExample")}
        error={problem(field("label"))}
      />
    </View>
  );
}
