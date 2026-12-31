"use client";

import { translator, type Locale } from "@porcelain/i18n";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { useState } from "react";
import { ChevronDownIcon } from "../../ui/icons.ts";

const row = "flex gap-3 px-4 py-3.5";

export function ReadInSteps({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const [reviewed, setReviewed] = useState<ReadonlySet<string>>(new Set(["page"]));
  const steps = [
    { id: "page", title: t("steps.page"), about: t("steps.page.about") },
    { id: "guest", title: t("steps.guest"), about: t("steps.guest.about") },
    { id: "late", title: t("steps.late"), about: t("steps.late.about") },
  ];
  return (
    <div className="grid gap-3">
      <p className="text-sm font-medium" aria-live="polite">
        {t("review.progress.files", { done: reviewed.size, files: steps.length })}
      </p>
      <ol className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
        {steps.map(({ id, title, about }) => (
          <li key={id} className="border-b">
            <label
              htmlFor={`step-${id}`}
              className={`${row} cursor-pointer items-start hover:bg-hover`}
            >
              <Checkbox
                id={`step-${id}`}
                className="mt-1"
                checked={reviewed.has(id)}
                onCheckedChange={(checked) => {
                  const next = new Set(reviewed);
                  if (checked === true) next.add(id);
                  else next.delete(id);
                  setReviewed(next);
                }}
              />
              <span className="grid gap-0.5">
                <span className="font-medium">{title}</span>
                <span className="text-muted-foreground">{about}</span>
              </span>
            </label>
          </li>
        ))}
        <li>
          <details className="group">
            <summary
              className={`${row} cursor-pointer list-none items-center text-muted-foreground hover:bg-hover [&::-webkit-details-marker]:hidden`}
            >
              <ChevronDownIcon
                aria-hidden="true"
                className="size-4 -rotate-90 transition-transform duration-200 group-open:rotate-0"
              />
              {t("steps.quick")}
            </summary>
            <p className="px-4 pb-4 pl-11 text-muted-foreground">{t("steps.quick.about")}</p>
          </details>
        </li>
      </ol>
    </div>
  );
}
