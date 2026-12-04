import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { IconButton, Text } from "@quintal/ui/mobile";
import { getCalendars } from "expo-localization";
import { Platform, Pressable, Text as NativeText, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { localDate, localTime, wallClock, writeDay, writeTime } from "./dates.ts";
import { useToday } from "./hooks/use-today.ts";
import { useLanguage } from "./language.ts";

interface FieldProps {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  error?: string;
  hideLabel?: boolean;
}

interface PickerProps {
  mode: "date" | "time";
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  error?: string;
}

function useClock(mode: PickerProps["mode"], value: string | null) {
  const { t, locale } = useLanguage();
  const today = useToday();
  const uses24hourClock = getCalendars()[0]?.uses24hourClock ?? null;
  const date = mode === "date";
  return {
    locale,
    uses24hourClock,
    shown: date ? wallClock(value ?? today) : wallClock(today, value ?? "08:00"),
    read: (picked: Date) => (date ? localDate(picked.getTime()) : localTime(picked)),
    text:
      value === null
        ? t(date ? "picker.chooseDate" : "picker.chooseTime")
        : date
          ? writeDay(value, locale)
          : writeTime(value, locale, uses24hourClock),
  };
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

function CompactPicker({ mode, label, value, onChange, error }: PickerProps) {
  const clock = useClock(mode, value);
  const accent = useCSSVariable("--color-primary");
  if (value === null) {
    return (
      <FieldButton
        label={label}
        text={clock.text}
        empty
        error={error !== undefined}
        onPress={() => onChange(clock.read(clock.shown))}
      />
    );
  }
  return (
    <View className="min-h-12 flex-1 flex-row items-center">
      <DateTimePicker
        mode={mode}
        display="compact"
        value={clock.shown}
        locale={mode === "date" ? clock.locale : undefined}
        accentColor={typeof accent === "string" ? accent : undefined}
        accessibilityLabel={label}
        onValueChange={(_, picked) => onChange(clock.read(picked))}
      />
    </View>
  );
}

function DialogPicker({ mode, label, value, onChange, error }: PickerProps) {
  const clock = useClock(mode, value);
  return (
    <FieldButton
      label={label}
      text={clock.text}
      empty={value === null}
      error={error !== undefined}
      onPress={() =>
        DateTimePickerAndroid.open({
          mode,
          value: clock.shown,
          is24Hour: clock.uses24hourClock ?? undefined,
          onValueChange: (_, picked) => onChange(clock.read(picked)),
        })
      }
    />
  );
}

function PickerField({
  hideLabel,
  onClear,
  ...picker
}: PickerProps & { hideLabel?: boolean; onClear?: () => void }) {
  const { t } = useLanguage();
  const Picker = Platform.OS === "ios" ? CompactPicker : DialogPicker;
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

export function DateField(props: FieldProps & { onClear?: () => void }) {
  return <PickerField mode="date" {...props} />;
}

export function TimeField(props: FieldProps) {
  return <PickerField mode="time" {...props} />;
}
