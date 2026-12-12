import {
  alertKinds,
  doseVerb,
  limits,
  medicineColors,
  medicineForms,
  repeatUnits,
  scheduleKinds,
  unitForForm,
  unitsForForm,
  type DoseUnit,
  type DoseVerb,
  type MedicineForm,
} from "@capshug/contracts";
import type { ReactNode } from "react";
import { View } from "react-native";
import {
  Button,
  Choice,
  ColorDot,
  DateField,
  IconButton,
  MultiChoice,
  OptionalDateField,
  SwatchPicker,
  SwitchRow,
  Text,
  TextField,
  TimeField,
  useLanguage,
} from "../../ui/index.ts";
import { doseLabel, howMuchLabel } from "../medicines/wording.ts";
import {
  fieldOf,
  newDoseTime,
  newSchedule,
  withFields,
  type CourseEndDraft,
  type DoseTimeDraft,
  type MedicineDraft,
  type NewMedicineDraft,
  type ScheduleDraft,
} from "./draft.ts";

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

function ScheduleBlock({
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

export function StockField({
  value,
  unit,
  problem,
  onChange,
  hideLabel = false,
}: {
  value: string;
  unit: DoseUnit;
  problem: ProblemText;
  onChange: (value: string) => void;
  hideLabel?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <View className="gap-1.5">
      <TextField
        label={howMuchLabel(t, unit, {
          many: "medicineForm.stockHowMany",
          much: "medicineForm.stockHowMuch",
        })}
        value={value}
        onChange={onChange}
        keyboard="decimal"
        hideLabel={hideLabel}
        error={problem("stock")}
      />
      <Text variant="quiet">{t("medicineForm.stockHint")}</Text>
    </View>
  );
}

export function BoxSizeField({
  value,
  unit,
  problem,
  onChange,
}: {
  value: string;
  unit: DoseUnit;
  problem: ProblemText;
  onChange: (value: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <TextField
      label={howMuchLabel(t, unit, {
        many: "medicineForm.boxHowMany",
        much: "medicineForm.boxHowMuch",
      })}
      value={value}
      onChange={onChange}
      keyboard="decimal"
      error={problem("boxSize")}
    />
  );
}

export function CourseEndFields({
  draft,
  unit,
  counting,
  problem,
  onChange,
}: {
  draft: CourseEndDraft;
  unit: DoseUnit;
  counting: boolean;
  problem: ProblemText;
  onChange: (draft: CourseEndDraft) => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      <OptionalDateField
        label={t("courseEnd.lastDay")}
        value={draft.lastDay}
        onChange={(lastDay) => onChange({ ...draft, lastDay })}
        onClear={() => onChange({ ...draft, lastDay: null })}
        error={problem("lastDay")}
      />
      {counting ? (
        <TextField
          label={howMuchLabel(t, unit, {
            many: "courseEnd.stopAtMany",
            much: "courseEnd.stopAtMuch",
          })}
          value={draft.stopAt}
          onChange={(stopAt) => onChange({ ...draft, stopAt })}
          keyboard="decimal"
          error={problem("stopAt")}
        />
      ) : null}
    </>
  );
}

export function FormFields({
  form,
  unit,
  onChange,
}: {
  form: MedicineForm;
  unit: DoseUnit;
  onChange: (shape: { form: MedicineForm; unit: DoseUnit }) => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      <View className="gap-1.5">
        <Text variant="label">{t("medicineForm.form")}</Text>
        <Choice
          label={t("medicineForm.form")}
          value={form}
          onChange={(chosen) => onChange({ form: chosen, unit: unitForForm(chosen, unit) })}
          options={medicineForms.map((choice) => ({ value: choice, label: t(`form.${choice}`) }))}
        />
      </View>
      {form === "injection" ? (
        <View className="gap-1.5">
          <Text variant="label">{t("medicineForm.injectionUnit")}</Text>
          <Choice
            label={t("medicineForm.injectionUnit")}
            value={unit}
            onChange={(chosen) => onChange({ form, unit: chosen })}
            options={unitsForForm.injection.map((choice) => ({
              value: choice,
              label: t(`medicineForm.injectionUnit.${choice}`),
            }))}
            fill
          />
        </View>
      ) : null}
    </>
  );
}

export function MedicineFields({
  draft,
  problem,
  onChange,
  newId,
  today,
  afterName,
  afterForm,
  afterSchedules,
}: {
  draft: MedicineDraft;
  problem: ProblemText;
  onChange: (draft: MedicineDraft) => void;
  newId: () => string;
  today: string;
  afterName?: ReactNode;
  afterForm?: ReactNode;
  afterSchedules?: ReactNode;
}) {
  const { t } = useLanguage();
  const set = (changes: Partial<MedicineDraft>) => onChange({ ...draft, ...changes });
  const { unit, schedules } = draft;
  return (
    <>
      <TextField
        label={t("medicineForm.name")}
        value={draft.name}
        onChange={(name) => set({ name })}
        error={problem("name")}
      />
      {afterName}
      <FormFields form={draft.form} unit={unit} onChange={set} />
      <TextField
        label={t("medicineForm.strength")}
        value={draft.strength}
        onChange={(strength) => set({ strength })}
        placeholder={t("medicineForm.strengthExample")}
        error={problem("strength")}
      />
      <BoxSizeField
        value={draft.boxSize}
        unit={unit}
        problem={problem}
        onChange={(boxSize) => set({ boxSize })}
      />
      {afterForm}
      <SwatchPicker
        label={t("medicineForm.color")}
        options={medicineColors}
        value={draft.color}
        optionLabel={(color) => t(`color.${color}`)}
        onChange={(color) => set({ color })}
      >
        {(color) => <ColorDot color={color} />}
      </SwatchPicker>
      <Text variant="heading">
        {t("medicineForm.schedules", { context: doseVerb(draft.form) })}
      </Text>
      {schedules.map((schedule, index) => (
        <ScheduleBlock
          key={schedule.id}
          number={index + 1}
          schedule={schedule}
          unit={unit}
          verb={doseVerb(draft.form)}
          problem={problem}
          newKey={newId}
          onChange={(changed) =>
            set({ schedules: schedules.map((entry, at) => (at === index ? changed : entry)) })
          }
          onRemove={
            schedules.length > 1
              ? () => set({ schedules: schedules.filter((_, at) => at !== index) })
              : undefined
          }
        />
      ))}
      {schedules.length < limits.schedulesPerMedicine ? (
        <Button
          kind="secondary"
          label={t("medicineForm.addSchedule")}
          onPress={() => set({ schedules: [...schedules, newSchedule(newId(), newId(), today)] })}
        />
      ) : null}
      <View className="gap-1.5">
        <Text variant="label">{t("medicineForm.alert")}</Text>
        <Choice
          label={t("medicineForm.alert")}
          value={draft.alert}
          onChange={(alert) => set({ alert })}
          options={alertKinds.map((alert) => ({ value: alert, label: t(`alert.${alert}`) }))}
        />
        <Text variant="quiet">{t(`alertAbout.${draft.alert}`)}</Text>
      </View>
      {afterSchedules}
      <TextField
        label={t("medicineForm.notes")}
        value={draft.notes}
        onChange={(notes) => set({ notes })}
        lines="paragraph"
        error={problem("notes")}
      />
    </>
  );
}

export function NewMedicineFields({
  draft,
  problem,
  onChange,
  newId,
  today,
  afterName,
}: {
  draft: NewMedicineDraft;
  problem: ProblemText;
  onChange: (draft: NewMedicineDraft) => void;
  newId: () => string;
  today: string;
  afterName?: ReactNode;
}) {
  return (
    <MedicineFields
      draft={draft}
      problem={problem}
      onChange={(fields) => onChange(withFields(draft, fields))}
      newId={newId}
      today={today}
      afterName={afterName}
      afterForm={
        <StockField
          value={draft.stock}
          unit={draft.unit}
          problem={problem}
          onChange={(stock) => onChange({ ...draft, stock })}
        />
      }
      afterSchedules={
        <CourseEndFields
          draft={draft.courseEnd}
          unit={draft.unit}
          counting={draft.stock.trim() !== ""}
          problem={problem}
          onChange={(courseEnd) => onChange({ ...draft, courseEnd })}
        />
      }
    />
  );
}
