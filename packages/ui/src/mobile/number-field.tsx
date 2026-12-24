import { ChatAnswers } from "./chat.tsx";
import { numberMeanings, writeNumber } from "./numbers.ts";
import { TextField } from "./text-field.tsx";

export interface NumberFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Shown as it is, unless the number can mean two things. Then the field asks which one. */
  error?: string;
  hideLabel?: boolean;
  signed?: boolean;
}

export function NumberField({
  locale,
  askWhich,
  label,
  value,
  onChange,
  error,
  hideLabel,
  signed,
}: NumberFieldProps & {
  locale: string;
  askWhich: (one: string, other: string) => string;
}) {
  const [one, other] = error === undefined ? [] : numberMeanings(value, locale, { signed });
  const asked = one === undefined || other === undefined ? undefined : ([one, other] as const);
  const shown = (meaning: number) =>
    meaning.toLocaleString(locale, { maximumFractionDigits: 3 }).replace("-", "−");
  return (
    <TextField
      label={label}
      value={value}
      onChange={onChange}
      keyboard="decimal"
      hideLabel={hideLabel}
      error={asked ? askWhich(shown(asked[0]), shown(asked[1])) : error}
      answers={
        asked && (
          <ChatAnswers
            answers={asked.map((meaning) => ({
              label: shown(meaning),
              onPress: () => onChange(writeNumber(meaning, locale)),
            }))}
          />
        )
      }
    />
  );
}
