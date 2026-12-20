"use client";

import { translator, type Locale } from "@capshug/i18n";
import { ChoiceChips, type Choice } from "@quintal/landing/web";
import { Button } from "@quintal/ui/shadcn/button";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { useState } from "react";
import { analytics } from "../../integrations/startup.ts";
import { Blister } from "../../ui/blister.tsx";
import { CalendarDaysIcon, CheckIcon, ClockIcon, PillIcon, RepeatIcon } from "../../ui/icons.ts";
import { wallClock } from "../../text.ts";
import { packState } from "../packs/pack.ts";
import { moreBoxesText, stockText } from "../packs/stock.ts";
import {
  dosesLeft,
  openDay,
  refill,
  scheduleChoices,
  take,
  type Day,
  type ScheduleChoice,
} from "./schedule.ts";

const icons = {
  daily: RepeatIcon,
  weekdays: CalendarDaysIcon,
  hours: ClockIcon,
  as_needed: PillIcon,
};

const rowDelays = ["[animation-delay:0ms]", "[animation-delay:60ms]", "[animation-delay:120ms]"];

const isoWeek = [1, 2, 3, 4, 5, 6, 7] as const;

function openAll(): Record<ScheduleChoice, Day> {
  return {
    daily: openDay("daily"),
    weekdays: openDay("weekdays"),
    hours: openDay("hours"),
    as_needed: openDay("as_needed"),
  };
}

function timeNow() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function TryASchedule({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const clock = wallClock(locale);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" });
  const longWeekday = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
  const choices: Choice<ScheduleChoice>[] = scheduleChoices.map((choice) => ({
    value: choice,
    label: t(`try.${choice}`),
    icon: icons[choice],
  }));
  const [choice, setChoice] = useState<ScheduleChoice>("daily");
  const [days, setDays] = useState(openAll);
  const day = days[choice];
  const name = t(`try.${choice}.name`);
  const pack = packState(day.medicine);
  const left = dosesLeft(day);
  const schedule = day.medicine.schedule;
  const { verb } = day.medicine;
  const chosenDays = schedule.kind === "times" ? (schedule.weekdays ?? []) : [];

  function change(next: Day) {
    setDays((current) => ({ ...current, [choice]: next }));
  }

  function count() {
    if (day.times.length === 0) return t("today.nothingToday", { context: verb });
    if (left === 0) return t("today.allDone");
    if (left === 1) return t("today.leftOne");
    return t("today.leftMany", { number: left });
  }

  function row(status: string, taken: boolean, index: number | null) {
    return (
      <li
        key={index ?? "as-needed"}
        className={`flex min-h-14 animate-arrive items-center gap-3 border-b border-border py-1.5 last:border-b-0 ${rowDelays[index ?? 0] ?? ""}`}
      >
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="truncate font-medium">{name}</span>
          <span className="text-sm text-muted-foreground">{status}</span>
        </span>
        {taken ? (
          <span className="grid size-9 shrink-0 place-content-center rounded-full bg-primary/12 text-selected">
            <CheckIcon className="size-4 animate-pop" strokeWidth={3} aria-hidden="true" />
          </span>
        ) : (
          <Button
            variant="outline"
            disabled={day.medicine.stock <= 0}
            onClick={() => change(take(day, index, timeNow()))}
            aria-label={t("today.takeNamed", { name, context: verb })}
          >
            {t("today.take", { context: verb })}
          </Button>
        )}
      </li>
    );
  }

  const lastTaken = day.taken.at(-1);
  const rows =
    day.times.length === 0
      ? [
          row(
            lastTaken
              ? t("today.takenAt", { time: clock(lastTaken), context: verb })
              : t("today.whenNeeded"),
            false,
            null,
          ),
        ]
      : day.times.map((time, index) => {
          const at = day.taken[index] ?? null;
          return row(
            at === null
              ? t("today.dueAt", { time: clock(time) })
              : t("today.takenAt", { time: clock(at), context: verb }),
            at !== null,
            index,
          );
        });

  return (
    <div className="grid animate-rise gap-4 [animation-delay:240ms]">
      <ChoiceChips
        label={t("schedule.kind")}
        choices={choices}
        value={choice}
        onChoose={(value) => {
          analytics.heroChoiceChosen(value);
          setChoice(value);
        }}
      />

      <Card>
        <CardContent className="flex flex-col gap-3">
          <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 className="font-heading text-xl font-semibold tracking-tight">
              {t("today.title")}
            </h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {count()}
            </p>
          </header>

          <div className="min-h-42">
            <ul key={choice} className="grid content-start">
              {rows}
            </ul>
            {chosenDays.length > 0 ? (
              <ol className="mt-3 flex animate-arrive gap-1.5 [animation-delay:120ms]">
                {isoWeek.map((iso) => {
                  const date = Date.UTC(2026, 0, 4 + iso);
                  const on = chosenDays.includes(iso);
                  return (
                    <li
                      key={iso}
                      data-on={on ? "" : undefined}
                      className="grid size-8 place-content-center rounded-full text-sm font-semibold text-muted-foreground ring-1 ring-border data-on:bg-primary data-on:text-primary-foreground data-on:ring-primary"
                    >
                      <span aria-hidden="true">{weekday.format(date)}</span>
                      <span className="sr-only">{longWeekday.format(date)}</span>
                    </li>
                  );
                })}
              </ol>
            ) : null}
          </div>

          <div
            data-low={pack.low ? "" : undefined}
            className="grid gap-2 rounded-xl border border-border p-3 transition-colors duration-300 data-low:border-running-low"
          >
            <div className="flex min-h-10 items-center justify-between gap-3">
              <p
                className="text-sm font-medium text-muted-foreground data-low:text-running-low"
                data-low={pack.low ? "" : undefined}
                aria-live="polite"
              >
                {stockText(t, locale, pack)}
              </p>
              {pack.low ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="animate-arrive"
                  onClick={() => change(refill(day))}
                >
                  {t("medicines.refill")}
                </Button>
              ) : null}
            </div>
            <div className="flex min-h-17 items-center gap-3">
              <Blister
                full={pack.open}
                rows={pack.rows}
                label={[
                  t("medicines.packLevel", { left: pack.open, total: pack.total }),
                  ...(pack.extraBoxes > 0 ? [moreBoxesText(t, pack.extraBoxes)] : []),
                ].join(", ")}
              />
              {pack.extraBoxes > 0 ? (
                <span aria-hidden="true" className="text-sm text-muted-foreground">
                  {moreBoxesText(t, pack.extraBoxes)}
                </span>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <p key={choice} className="min-h-[3lh] animate-arrive text-sm text-muted-foreground">
        {t(`try.${choice}.note`)} {t("try.unsaved")}
      </p>
    </div>
  );
}
