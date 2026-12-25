import type { Medicine } from "@capshug/contracts";
import { useState, type ReactNode } from "react";
import { atWallClock } from "../../ui/dates.ts";
import { DateField, NumberField, Text, useLanguage, useToday } from "../../ui/index.ts";
import { priceField, readAdded, readPriceCents } from "../medicines/amounts.ts";
import { howMuchLabel } from "../medicines/wording.ts";
import { priceCurrency } from "./currency.ts";

export interface RefillDraft {
  readonly quantity: string;
  readonly boughtOn: string;
  readonly price: string;
}

export function useRefillDraft(started: () => RefillDraft) {
  const { locale } = useLanguage();
  const today = useToday();
  const [draft, setDraft] = useState(started);
  const { boughtOn } = draft;
  const quantity = readAdded(draft.quantity, locale);
  const priceCents = draft.price.trim() === "" ? undefined : readPriceCents(draft.price, locale);
  const futureDate = boughtOn > today;
  const occurredAt = boughtOn === today ? undefined : atWallClock(boughtOn, "12:00");
  return {
    draft,
    change: (changed: Partial<RefillDraft>) => setDraft((before) => ({ ...before, ...changed })),
    wrong: { quantity: quantity === null, date: futureDate, price: priceCents === null },
    typed:
      quantity === null || priceCents === null || futureDate
        ? null
        : { quantity, priceCents, occurredAt },
  };
}

export function RefillFields({
  medicine,
  currency,
  form: { draft, change, wrong },
  checked,
  children,
}: {
  medicine: Medicine;
  currency: string | null;
  form: Omit<ReturnType<typeof useRefillDraft>, "typed">;
  checked: boolean;
  children?: ReactNode;
}) {
  const { t, locale } = useLanguage();
  return (
    <>
      <Text variant="name">{medicine.name}</Text>
      <NumberField
        label={howMuchLabel(t, medicine.unit, { many: "refill.howMany", much: "refill.howMuch" })}
        value={draft.quantity}
        onChange={(quantity) => change({ quantity })}
        error={checked && wrong.quantity ? t("refill.invalidQuantity") : undefined}
      />
      <DateField
        label={t("refill.boughtOn")}
        value={draft.boughtOn}
        onChange={(boughtOn) => change({ boughtOn })}
        error={checked && wrong.date ? t("refill.invalidDate") : undefined}
      />
      {currency === null ? null : (
        <>
          <NumberField
            label={t("refill.price", { currency: priceCurrency(currency, locale) })}
            value={draft.price}
            onChange={(price) => change({ price })}
            error={
              checked && wrong.price
                ? t("refill.invalidPrice", { example: priceField(2490, locale) })
                : undefined
            }
          />
          {children}
        </>
      )}
    </>
  );
}
