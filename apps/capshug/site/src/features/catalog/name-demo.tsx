"use client";

import { translator, type Locale } from "@capshug/i18n";
import { useLoop } from "@quintal/landing/web";
import { pickedMedicine, suggestionsFor, typing } from "./catalog.ts";

const steps = typing.length + 2;

export function NameDemo({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const { ref, step } = useLoop<HTMLDivElement>(steps, 650);
  const typed = typing[step];
  const chosen = typed === undefined ? pickedMedicine(locale) : undefined;
  const suggestions = typed === undefined ? [] : suggestionsFor(locale, typed);
  const pointing = step === typing.length - 1;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="grid min-h-80 content-start gap-2 rounded-xl bg-card p-4 text-card-foreground ring-1 ring-foreground/10 sm:p-5"
    >
      <p className="text-sm font-medium">{t("medicineForm.name")}</p>
      <p className="flex h-11 items-center rounded-lg border border-input px-3 text-base ring-3 ring-ring/20">
        <span className="truncate">{chosen ? chosen.name : typed}</span>
        {chosen ? null : <span className="ml-px h-5 w-0.5 bg-foreground" />}
      </p>
      {chosen ? (
        <p key="chosen" className="animate-arrive text-sm text-muted-foreground">
          {t("medicinePage.ingredient", { ingredient: chosen.ingredient })}
        </p>
      ) : (
        <ul className="grid">
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.name}
              data-pointed={pointing && index === 0 ? "" : undefined}
              className="grid animate-arrive gap-0.5 border-b border-border px-2 py-2 transition-colors duration-200 last:border-b-0 data-pointed:bg-primary/12"
            >
              <span className="truncate font-medium">{suggestion.name}</span>
              <span className="truncate text-sm text-muted-foreground">
                {suggestion.ingredient}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
