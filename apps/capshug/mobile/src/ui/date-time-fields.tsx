import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Button, IconButton, Sheet, Text } from "@quintal/ui/mobile";
import { useState } from "react";
import { Platform, Pressable, Text as NativeText, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { localDate, phoneDate, wallTimeIn, writeDay } from "./dates.ts";
import { useClock } from "./hooks/use-clock.ts";
import { useToday } from "./hooks/use-today.ts";
import { useLanguage } from "./language.ts";

type Mode = "date" | "time";

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hideLabel?: boolean;
}

interface PickerProps {
  mode: Mode;
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  error?: string;
}

function usePickerValue(mode: Mode, value: string | null) {
  const { t, locale } = useLanguage();
  const today = useToday();
  const clock = useClock();
  const date = mode === "date";
  return {
    locale,
    uses24hourClock: clock.uses24hourClock,
    shown: date ? phoneDate(value ?? today) : phoneDate(today, value ?? "08:00"),
    read: (picked: Date) => (date ? localDate(picked.getTime()) : wallTimeIn(picked.toISOString())),
    text:
      value === null
        ? t(date ? "picker.chooseDate" : "picker.addTime")
        : date
          ? writeDay(value, locale)
          : clock.writeTime(value),
  };
}

function useAccent() {
  const accent = useCSSVariable("--color-selected");
  return typeof accent === "string" ? accent : undefined;
}

function FieldButton({
  label,
  text,
  empty,
  error,
  onPress,
}: {
  label: string;
  text: string;
  empty: boolean;
  error: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={{ text }}
      onPress={onPress}
      className={`min-h-12 flex-1 justify-center rounded-4xl border bg-input/30 px-4 active:bg-muted ${error ? "border-destructive" : "border-input"}`}
    >
      <NativeText
        numberOfLines={1}
        adjustsFontSizeToFit
        className={`font-sans text-[17px] ${empty ? "text-muted-foreground" : "text-foreground"}`}
      >
        {text}
      </NativeText>
    </Pressable>
  );
}

function CompactPicker({ mode, label, value, onChange }: PickerProps) {
  const picker = usePickerValue(mode, value);
  const accent = useAccent();
  return (
    <View className="min-h-12 flex-1 flex-row items-center">
      <DateTimePicker
        mode={mode}
        display="compact"
        value={picker.shown}
        locale={mode === "date" ? picker.locale : undefined}
        accentColor={accent}
        accessibilityLabel={label}
        onValueChange={(_, picked) => onChange(picker.read(picked))}
      />
    </View>
  );
}

export function MonthCalendar({ label, value, latest, onChange }: FieldProps & { latest: string }) {
  const picker = usePickerValue("date", value);
  const accent = useAccent();
  if (Platform.OS !== "ios") return <DateField label={label} value={value} onChange={onChange} />;
  return (
    <DateTimePicker
      mode="date"
      display="inline"
      value={picker.shown}
      maximumDate={phoneDate(latest)}
      locale={picker.locale}
      accentColor={accent}
      accessibilityLabel={label}
      onValueChange={(_, picked) => onChange(picker.read(picked))}
    />
  );
}

function SheetPicker({ mode, label, value, onChange, error }: PickerProps) {
  const { t } = useLanguage();
  const picker = usePickerValue(mode, value);
  const accent = useAccent();
  const [pending, setPending] = useState<Date | null>(null);
  const close = () => setPending(null);
  return (
    <>
      <FieldButton
        label={label}
        text={picker.text}
        empty={value === null}
        error={error !== undefined}
        onPress={() => setPending(picker.shown)}
      />
      <Sheet open={pending !== null} title={label} closeLabel={t("picker.close")} onClose={close}>
        {pending === null ? null : (
          <View className="gap-3">
            <DateTimePicker
              mode={mode}
              display={mode === "date" ? "inline" : "spinner"}
              value={pending}
              locale={mode === "date" ? picker.locale : undefined}
              accentColor={accent}
              accessibilityLabel={label}
              onValueChange={(_, picked) => setPending(picked)}
            />
            <Button
              label={t("picker.done")}
              onPress={() => {
                onChange(picker.read(pending));
                close();
              }}
            />
          </View>
        )}
      </Sheet>
    </>
  );
}

function DialogPicker({ mode, label, value, onChange, error }: PickerProps) {
  const picker = usePickerValue(mode, value);
  return (
    <FieldButton
      label={label}
      text={picker.text}
      empty={value === null}
      error={error !== undefined}
      onPress={() =>
        DateTimePickerAndroid.open({
          mode,
          value: picker.shown,
          is24Hour: picker.uses24hourClock ?? undefined,
          onValueChange: (_, picked) => onChange(picker.read(picked)),
        })
      }
    />
  );
}

function Picker(props: PickerProps) {
  if (Platform.OS !== "ios") return <DialogPicker {...props} />;
  return props.value === null ? <SheetPicker {...props} /> : <CompactPicker {...props} />;
}

function PickerField({
  hideLabel,
  onClear,
  ...picker
}: PickerProps & { hideLabel?: boolean; onClear?: () => void }) {
  const { t } = useLanguage();
  return (
    <View className="gap-1.5">
      {hideLabel ? null : <Text variant="label">{picker.label}</Text>}
      <View className="flex-row items-center gap-2">
        <Picker {...picker} />
        {onClear === undefined ? null : picker.value === null ? (
          <View className="w-10" />
        ) : (
          <IconButton icon="close" label={t("picker.clearDate")} onPress={onClear} />
        )}
      </View>
      {picker.error ? <Text variant="error">{picker.error}</Text> : null}
    </View>
  );
}

export function DateField(props: FieldProps) {
  return <PickerField mode="date" {...props} />;
}

export function OptionalDateField(
  props: Omit<FieldProps, "value"> & { value: string | null; onClear: () => void },
) {
  return <PickerField mode="date" {...props} />;
}

export function TimeField(props: Omit<FieldProps, "value"> & { value: string | null }) {
  return <PickerField mode="time" {...props} />;
}
