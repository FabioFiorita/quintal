"use client";

import type { Schedule } from "@capshug/contracts";
import { doseVerb } from "@capshug/contracts/rules";
import { translator, type Locale } from "@capshug/i18n";
import { useLoop } from "@quintal/landing/web";
import { Button } from "@quintal/ui/shadcn/button";
import { Blister, Level } from "../../ui/blister.tsx";
import { packState, type Medicine } from "./pack.ts";
import { stockText } from "./stock.ts";

const started = { startsOn: "2026-01-05", label: null, effectiveFrom: "2026-01-05T00:00:00.000Z" };

function twiceADay(id: string, amount: number): Schedule {
  return {
    ...started,
    id,
    kind: "times",
    times: [
      { time: "08:00", amount },
      { time: "20:00", amount },
    ],
    every: 1,
    unit: "day",
    weekdays: null,
    cycle: null,
  };
}

const metforminStock = [16, 15, 14, 13, 13] as const;

export function PacksDemo({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const { ref, step } = useLoop<HTMLDivElement>(metforminStock.length, 1300);
  const packs: { name: string; medicine: Medicine; unit: "count" | "ml" }[] = [
    {
      name: t("try.daily.name"),
      medicine: {
        verb: doseVerb("pill"),
        schedule: twiceADay("losartan", 1),
        stock: 24,
        packSize: 30,
        box: 30,
      },
      unit: "count",
    },
    {
      name: t("remind.medicine"),
      medicine: {
        verb: doseVerb("pill"),
        schedule: twiceADay("metformin", 1),
        stock: metforminStock[step] ?? 13,
        packSize: 20,
        box: 20,
      },
      unit: "count",
    },
    {
      name: t("packs.syrup"),
      medicine: {
        verb: doseVerb("liquid"),
        schedule: twiceADay("syrup", 7.5),
        stock: 105,
        packSize: 120,
        box: 120,
      },
      unit: "ml",
    },
  ];
  return (
    <div ref={ref} aria-hidden="true" className="grid gap-3">
      {packs.map(({ name, medicine, unit }) => {
        const pack = packState(medicine);
        const label = t("medicines.namedPackLevel", {
          name,
          left: pack.left,
          total: pack.total,
        });
        return (
          <div
            key={name}
            data-low={pack.low ? "" : undefined}
            className="grid gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-card-foreground transition-colors duration-300 data-low:border-running-low"
          >
            <p className="font-semibold">{name}</p>
            {unit === "ml" ? (
              <Level fraction={pack.left / pack.total} label={label} />
            ) : (
              <Blister full={pack.left} popped={pack.popped} label={label} />
            )}
            <div className="flex min-h-8 items-center justify-between gap-3">
              <p
                data-low={pack.low ? "" : undefined}
                className="text-sm text-muted-foreground data-low:font-medium data-low:text-running-low"
              >
                {stockText(t, locale, pack)}
              </p>
              {pack.low ? (
                <Button variant="outline" size="sm" className="animate-arrive" tabIndex={-1}>
                  {t("medicines.refill")}
                </Button>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
