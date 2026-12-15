import { useTrackingAccess } from "../paywall/gate.ts";
import {
  alertKinds,
  doseVerb,
  limits,
  medicineColors,
  medicineForms,
  unitForForm,
  unitsForForm,
  type DoseUnit,
  type MedicineForm,
} from "@capshug/contracts";
import type { ReactNode } from "react";
import { View } from "react-native";
import {
  Button,
  Choice,
  ColorDot,
  OptionalDateField,
  SwatchPicker,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { howMuchLabel } from "../medicines/wording.ts";
import {
  newSchedule,
  withFields,
  type CourseEndDraft,
  type MedicineDraft,
  type NewMedicineDraft,
} from "./draft.ts";

import { ScheduleBlock, type ProblemText } from "./schedule-fields.tsx";

export { DoseRows, WeekdayPicker, IntervalFields, type ProblemText } from "./schedule-fields.tsx";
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
  const { basic } = useTrackingAccess();
  return (
    <MedicineFields
      draft={draft}
      problem={problem}
      onChange={(fields) =>
        onChange(basic ? { ...draft, ...fields, stock: "" } : withFields(draft, fields))
      }
      newId={newId}
      today={today}
      afterName={afterName}
      afterForm={
        basic ? null : (
          <StockField
            value={draft.stock}
            unit={draft.unit}
            problem={problem}
            onChange={(stock) => onChange({ ...draft, stock })}
          />
        )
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
