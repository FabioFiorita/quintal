const monthNumbers = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));

function dateFormats(locale: string) {
  const monthName = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" });
  return {
    monthOptions: monthNumbers.map((value) => ({
      value,
      label: monthName.format(new Date(`2000-${value}-01T00:00:00Z`)),
    })),
    month: new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
    day: new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "UTC",
    }),
    snapshot: new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }),
  };
}

const dates = {
  "en-US": dateFormats("en-US"),
  "pt-BR": dateFormats("pt-BR"),
};

type Locale = keyof typeof dates;

export function monthOptions(locale: Locale) {
  return dates[locale].monthOptions;
}

export function formatMonth(locale: Locale, month: string) {
  return dates[locale].month.format(new Date(`${month}-01T00:00:00Z`));
}

export function isMonth(value: string) {
  return /^(?!0000)\d{4}-(?:0[1-9]|1[0-2])$/.test(value);
}

export function shiftMonth(month: string, steps: number) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + steps);
  const shifted = date.toISOString().slice(0, 7);
  return isMonth(shifted) ? shifted : month;
}

export function formatDay(locale: Locale, date: string) {
  const day = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(day.getTime()) ? date : dates[locale].day.format(day);
}

export function formatSnapshot(locale: Locale, value: string) {
  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.getTime()) || value.length <= 10) return value;
  return `${dates[locale].snapshot.format(timestamp)} UTC`;
}

export function formatAmount(locale: Locale, amount: number, currency: string) {
  const digits = /^[A-Z]{3}$/.test(currency)
    ? new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
      }).resolvedOptions().minimumFractionDigits
    : 0;
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: 20,
  }).format(amount);
  return `${number} ${currency}`.trimEnd();
}
