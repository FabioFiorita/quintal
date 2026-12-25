import {
  doseAmountSchema,
  priceCentsSchema,
  stockAddedSchema,
  stockCountSchema,
} from "@capshug/contracts";
import { readNumber } from "../../ui/numbers.ts";

function numberThatFits(schema: Pick<typeof doseAmountSchema, "safeParse">, number: number | null) {
  return schema.safeParse(number).data ?? null;
}

export function readDose(text: string, locale: string) {
  return numberThatFits(doseAmountSchema, readNumber(text, locale));
}

export function readAdded(text: string, locale: string) {
  return numberThatFits(stockAddedSchema, readNumber(text, locale));
}

export function readStock(text: string, locale: string) {
  return numberThatFits(stockCountSchema, readNumber(text, locale));
}

export function readPriceCents(text: string, locale: string) {
  const price = readNumber(text, locale);
  return numberThatFits(priceCentsSchema, price === null ? null : Math.round(price * 100));
}

export function shownStock(stock: number) {
  return Math.round(stock * 100) / 100;
}

export function formatPrice(cents: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

export function priceField(cents: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(cents / 100);
}
