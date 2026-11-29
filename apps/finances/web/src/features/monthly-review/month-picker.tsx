import { useFinancesTranslation } from "@finances/i18n";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "../../ui/icons.ts";
import { isMonth, monthOptions, shiftMonth } from "./format.ts";

export function MonthPicker({
  month,
  onChange,
}: {
  month: string;
  onChange: (value: string) => void;
}) {
  const { t, locale } = useFinancesTranslation();
  const [draftYear, setDraftYear] = useState<string>();
  const year = month.slice(0, 4);
  const monthNumber = month.slice(5);

  function stepMonth(steps: number) {
    setDraftYear(undefined);
    onChange(shiftMonth(month, steps));
  }

  return (
    <fieldset className="month-picker">
      <legend className="field-label">{t("month.label")}</legend>
      <div className="month-control">
        <button
          type="button"
          aria-label={t("month.previous")}
          onClick={() => stepMonth(-1)}
          disabled={shiftMonth(month, -1) === month}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <select
          aria-label={t("month.name")}
          value={monthNumber}
          onChange={(event) => {
            setDraftYear(undefined);
            onChange(`${year}-${event.currentTarget.value}`);
          }}
        >
          {monthOptions(locale).map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          aria-label={t("month.year")}
          inputMode="numeric"
          maxLength={4}
          value={draftYear ?? year}
          onChange={(event) => {
            const nextYear = event.currentTarget.value;
            const value = `${nextYear}-${monthNumber}`;
            if (isMonth(value)) {
              setDraftYear(undefined);
              onChange(value);
            } else {
              setDraftYear(nextYear);
            }
          }}
          onBlur={() => setDraftYear(undefined)}
        />
        <button
          type="button"
          aria-label={t("month.next")}
          onClick={() => stepMonth(1)}
          disabled={shiftMonth(month, 1) === month}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
    </fieldset>
  );
}
