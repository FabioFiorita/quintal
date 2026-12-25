import { ChatAnswers } from "./chat.tsx";
import { useScreenLanguage } from "./language.ts";
import { numberMeanings, writeNumber } from "./numbers.ts";
import { TextField } from "./text-field.tsx";

export function NumberField({
  label,
  value,
  onChange,
  error,
  hideLabel,
  signed,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hideLabel?: boolean;
  signed?: boolean;
}) {
  const { t, locale } = useScreenLanguage();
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
      error={asked ? t("app.whichNumber", { one: shown(asked[0]), other: shown(asked[1]) }) : error}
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
