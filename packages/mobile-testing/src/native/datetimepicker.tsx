type Mode = "date" | "time";

interface PickerProps {
  mode?: Mode;
  value: Date;
  accessibilityLabel?: string;
  is24Hour?: boolean;
  onValueChange?: (
    event: { nativeEvent: { timestamp: number; utcOffset: number } },
    date: Date,
  ) => void;
  onDismiss?: () => void;
}

const pad = (number: number) => String(number).padStart(2, "0");

function written(mode: Mode, value: Date) {
  return mode === "time"
    ? `${pad(value.getHours())}:${pad(value.getMinutes())}`
    : `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

function picked(mode: Mode, text: string, value: Date) {
  if (mode === "time") {
    const [hours = 0, minutes = 0] = text.split(":").map(Number);
    return new Date(value.getFullYear(), value.getMonth(), value.getDate(), hours, minutes);
  }
  const [year = 0, month = 1, day = 1] = text.split("-").map(Number);
  return new Date(year, month - 1, day, value.getHours(), value.getMinutes());
}

function report(onValueChange: PickerProps["onValueChange"], date: Date) {
  onValueChange?.(
    { nativeEvent: { timestamp: date.getTime(), utcOffset: -date.getTimezoneOffset() } },
    date,
  );
}

function input(mode: Mode, value: Date, label: string) {
  const field = document.createElement("input");
  field.type = mode;
  field.value = written(mode, value);
  field.setAttribute("aria-label", label);
  return field;
}

export default function DateTimePicker({
  mode = "date",
  value,
  accessibilityLabel,
  onValueChange,
}: PickerProps) {
  return (
    <input
      type={mode}
      aria-label={accessibilityLabel}
      value={written(mode, value)}
      onChange={(event) => report(onValueChange, picked(mode, event.currentTarget.value, value))}
    />
  );
}

export const DateTimePickerAndroid = {
  open({ mode = "date", value, is24Hour, onValueChange, onDismiss }: PickerProps) {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-label", mode === "time" ? "Set time" : "Set date");
    if (is24Hour !== undefined) dialog.dataset.clock = is24Hour ? "24-hour" : "12-hour";
    const field = input(mode, value, mode === "time" ? "Time" : "Date");
    const button = (text: string, onPress: () => void) => {
      const element = document.createElement("button");
      element.type = "button";
      element.textContent = text;
      element.addEventListener("click", () => {
        dialog.remove();
        onPress();
      });
      return element;
    };
    dialog.append(
      field,
      button("Cancel", () => onDismiss?.()),
      button("OK", () => report(onValueChange, picked(mode, field.value, value))),
    );
    document.body.append(dialog);
  },
};
