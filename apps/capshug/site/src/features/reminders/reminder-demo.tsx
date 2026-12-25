"use client";

import { doseVerb } from "@capshug/contracts/rules";
import { translator, type Locale } from "@capshug/i18n";
import { writeTime } from "@capshug/i18n/dates";
import { amountWords } from "@capshug/i18n/medicine-words";
import { useLoop } from "@quintal/landing/web";

export function ReminderDemo({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const clock = (time: string) => writeTime(locale, time, null);
  const { ref, step } = useLoop<HTMLDivElement>(5, 1500);
  const pill = amountWords(t, locale, 1, { form: "pill", unit: "count" });
  const verb = doseVerb("pill", "pill");
  const losartan = t("try.daily.name");
  const metformin = t("remind.medicine");
  const actions = [
    t("reminders.take", { context: verb }),
    t("reminders.snooze5"),
    t("reminders.snooze15"),
  ];
  const followedUp = step >= 2;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="grid min-h-104 content-start gap-3 rounded-3xl bg-muted/70 p-4 ring-1 ring-foreground/5 sm:p-5"
    >
      <p
        key={followedUp ? "later" : "first"}
        className="animate-settle text-center font-heading text-5xl font-semibold tracking-tight tabular-nums"
      >
        {clock(followedUp ? "08:30" : "08:00")}
      </p>
      {followedUp ? (
        <Notice
          key="follow-up"
          time={t("remind.now")}
          title={t("reminders.followUpOne", { name: metformin, context: verb })}
          lines={[t("reminders.wasDue", { amount: pill, time: clock("08:00"), context: verb })]}
          actions={step >= 3 ? actions : undefined}
          pressed={step >= 4}
        />
      ) : null}
      <Notice
        key="due"
        time={followedUp ? clock("08:00") : t("remind.now")}
        title={t("reminders.dueMany", { context: verb })}
        lines={[
          t("reminders.amountOf", { amount: pill, name: losartan }),
          t("reminders.amountOf", { amount: pill, name: metformin }),
        ]}
        actions={step === 1 ? actions : undefined}
      />
    </div>
  );
}

function Notice({
  time,
  title,
  lines,
  actions,
  pressed = false,
}: {
  time: string;
  title: string;
  lines: readonly string[];
  actions?: readonly string[];
  pressed?: boolean;
}) {
  return (
    <div className="grid animate-rise gap-1.5">
      <div className="rounded-2xl bg-card px-3.5 py-3 text-card-foreground shadow-sm ring-1 ring-foreground/10">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <img
            className="size-5 rounded-md"
            src="/capshug-icon.png"
            alt=""
            width="20"
            height="20"
          />
          <span className="flex-1 font-medium">Capshug</span>
          <span>{time}</span>
        </p>
        <p className="mt-1.5 text-[15px] font-semibold">{title}</p>
        {lines.map((line) => (
          <p key={line} className="text-[15px]">
            {line}
          </p>
        ))}
      </div>
      {actions ? (
        <ul className="animate-arrive overflow-hidden rounded-2xl bg-card text-[15px] text-card-foreground ring-1 ring-foreground/10">
          {actions.map((action, index) => (
            <li
              key={action}
              data-pressed={pressed && index === 0 ? "" : undefined}
              className="border-b border-border px-3.5 py-2.5 transition-colors duration-200 last:border-b-0 data-pressed:bg-primary/12 data-pressed:font-semibold data-pressed:text-selected"
            >
              {action}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
