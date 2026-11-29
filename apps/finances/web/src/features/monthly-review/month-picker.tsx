import { useState } from "react";
import { ChevronLeft, ChevronRight } from "../../ui/icons.ts";
import { isMonth, shiftMonth } from "./format.ts";

export function MonthPicker({
  month,
  onChange,
}: {
  month: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string>();

  function stepMonth(steps: number) {
    setDraft(undefined);
    onChange(shiftMonth(month, steps));
  }

  return (
    <div className="month-picker">
      <label htmlFor="review-month" className="field-label">
        Review month
      </label>
      <div className="month-control">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => stepMonth(-1)}
          disabled={shiftMonth(month, -1) === month}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <input
          id="review-month"
          type="month"
          min="0001-01"
          max="9999-12"
          value={draft ?? month}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (isMonth(value)) {
              setDraft(undefined);
              onChange(value);
            } else {
              setDraft(value);
            }
          }}
          onBlur={() => setDraft(undefined)}
        />
        <button
          type="button"
          aria-label="Next month"
          onClick={() => stepMonth(1)}
          disabled={shiftMonth(month, 1) === month}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
