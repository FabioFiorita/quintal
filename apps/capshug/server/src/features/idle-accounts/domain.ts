const hour = 60 * 60 * 1000;
const day = 24 * hour;

export const askAfterIdleMs = 30 * day;
export const deleteAfterIdleMs = 365 * day;
export const firstWarningBeforeMs = 30 * day;
export const finalWarningBeforeMs = 7 * day;
export const recordOpenedEveryMs = hour;
export const claimLapsesAfterMs = 15 * 60 * 1000;

export interface Opened {
  language: string;
  timeZone: string | null;
}

export interface IdleStretch {
  accountId: string;
  openedAt: string;
}

export interface IdleAccount extends IdleStretch {
  email: string;
  language: string | null;
  timeZone: string | null;
  askedAt: string | null;
  firstWarningAt: string | null;
  finalWarningAt: string | null;
  deletesAt: string | null;
}

export interface IdleWindow {
  now: string;
  askedBefore: string;
  warnedBefore: string;
  claimsBefore: string;
}

export interface IdleAccountStore {
  recordOpened(
    accountId: string,
    opened: Opened,
    now: string,
    unchangedSince: string,
  ): Promise<void>;
  startClocks(now: string): Promise<void>;
  due(window: IdleWindow, limit: number): Promise<IdleAccount[]>;
  claim(stretch: IdleStretch, now: string, claimsBefore: string): Promise<boolean>;
  release(stretch: IdleStretch): Promise<void>;
  settle(
    stretch: IdleStretch,
    done: Partial<Pick<IdleAccount, "askedAt" | "firstWarningAt" | "finalWarningAt" | "deletesAt">>,
  ): Promise<void>;
  openedAt(accountId: string): Promise<string | null>;
  asked(accountIds: readonly string[]): Promise<Set<string>>;
}

export type IdleStep = "ask" | "first_warning" | "final_warning" | "delete";

const iso = (time: number) => new Date(time).toISOString();
const at = Date.parse;

export function idleWindow(now: string): IdleWindow {
  return {
    now,
    askedBefore: iso(at(now) - askAfterIdleMs),
    warnedBefore: iso(at(now) - deleteAfterIdleMs + firstWarningBeforeMs),
    claimsBefore: iso(at(now) - claimLapsesAfterMs),
  };
}

export function deletesAtAfter(
  account: IdleAccount,
  step: "first_warning" | "final_warning",
  now: string,
) {
  const notice = step === "first_warning" ? firstWarningBeforeMs : finalWarningBeforeMs;
  const planned = account.deletesAt ?? iso(at(account.openedAt) + deleteAfterIdleMs);
  return iso(Math.max(at(planned), at(now) + notice));
}

export function mayDelete(account: IdleAccount, now: string) {
  const { firstWarningAt, finalWarningAt, deletesAt } = account;
  if (firstWarningAt === null || finalWarningAt === null || deletesAt === null) return false;
  return (
    at(deletesAt) <= at(now) &&
    at(deletesAt) - at(firstWarningAt) >= firstWarningBeforeMs &&
    at(deletesAt) - at(finalWarningAt) >= finalWarningBeforeMs &&
    at(deletesAt) - at(account.openedAt) >= deleteAfterIdleMs
  );
}

export function nextStep(account: IdleAccount, now: string): IdleStep | null {
  const window = idleWindow(now);
  if (account.openedAt > window.askedBefore) return null;
  if (account.askedAt === null) return "ask";
  if (account.firstWarningAt === null) {
    return account.openedAt <= window.warnedBefore ? "first_warning" : null;
  }
  if (account.finalWarningAt === null) {
    const deletesAt = account.deletesAt ?? now;
    return at(deletesAt) - finalWarningBeforeMs <= at(now) ? "final_warning" : null;
  }
  return mayDelete(account, now) ? "delete" : null;
}
