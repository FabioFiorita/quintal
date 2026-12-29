import DateTimePicker from "@react-native-community/datetimepicker";
import { Button, Sheet, useThemeColors } from "@quintal/ui/mobile";
import { useState } from "react";
import { View } from "react-native";
import type { PickerProps } from "./date-time-picker.types.ts";
import { usePickerValue } from "./hooks/use-picker-value.ts";
import { useLanguage } from "./language.ts";
import { PickerButton } from "./picker-button.tsx";

export function Picker(props: PickerProps) {
  return props.value === null ? <SheetPicker {...props} /> : <CompactPicker {...props} />;
}

function CompactPicker({ mode, label, value, onChange }: PickerProps) {
  const picker = usePickerValue(mode, value);
  const [accent] = useThemeColors(["--color-selected"]);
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

function SheetPicker({ mode, label, value, onChange, error }: PickerProps) {
  const { t } = useLanguage();
  const picker = usePickerValue(mode, value);
  const [accent] = useThemeColors(["--color-selected"]);
  const [pending, setPending] = useState<Date | null>(null);
  const close = () => setPending(null);
  return (
    <>
      <PickerButton
        label={label}
        text={picker.text}
        empty={value === null}
        error={error !== undefined}
        onPress={() => setPending(picker.shown)}
      />
      <Sheet open={pending !== null} title={label} onClose={close}>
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
