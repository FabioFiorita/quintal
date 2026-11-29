const monthFormat = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const dayFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

const snapshotFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export function formatMonth(month: string) {
  return monthFormat.format(new Date(`${month}-01T00:00:00Z`));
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

export function formatDay(date: string) {
  const day = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(day.getTime()) ? date : dayFormat.format(day);
}

export function formatSnapshot(value: string) {
  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.getTime()) || value.length <= 10) return value;
  return `${snapshotFormat.format(timestamp)} UTC`;
}

export function formatAmount(amount: number, currency: string) {
  if (!/^[A-Z]{3}$/.test(currency)) return `${amount} ${currency}`.trimEnd();
  const digits = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).resolvedOptions().minimumFractionDigits;
  const number = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: 20,
  }).format(amount);
  return `${number} ${currency}`;
}
