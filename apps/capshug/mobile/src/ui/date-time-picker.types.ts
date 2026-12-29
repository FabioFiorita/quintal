export type PickerMode = "date" | "time";

export interface PickerProps {
  mode: PickerMode;
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  error?: string;
}

export interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hideLabel?: boolean;
}

export interface MonthCalendarProps extends FieldProps {
  latest: string;
}
