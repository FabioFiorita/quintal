import type { Claim } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";

export const countOf = (claims: readonly Claim[], status: Claim["status"]) =>
  claims.filter((claim) => claim.status === status).length;

export function useCounts() {
  const { t, locale } = useLanguage();
  const format = (number: number) => number.toLocaleString(locale);
  return {
    format,
    notChecked: (number: number) =>
      number === 1
        ? t("count.notChecked.one")
        : t("count.notChecked.many", { number: format(number) }),
    doubts: (number: number) =>
      number === 1 ? t("count.doubts.one") : t("count.doubts.many", { number: format(number) }),
    stale: (number: number) =>
      number === 1 ? t("count.stale.one") : t("count.stale.many", { number: format(number) }),
    files: (number: number) =>
      number === 1 ? t("count.files.one") : t("count.files.many", { number: format(number) }),
    left: (number: number) =>
      number === 1 ? t("count.left.one") : t("count.left.many", { number: format(number) }),
    leftHere: (number: number) => t("changes.left", { number: format(number) }),
    decisions: (number: number) =>
      number === 1
        ? t("count.decisions.one")
        : t("count.decisions.many", { number: format(number) }),
    outdated: (number: number) =>
      number === 1 ? t("count.outdated.one") : t("count.outdated.many", { number: format(number) }),
    uncommitted: (number: number) =>
      number === 1
        ? t("count.uncommitted.one")
        : t("count.uncommitted.many", { number: format(number) }),
    commit: (number: number) =>
      number === 1 ? t("count.commit.one") : t("count.commit.many", { number: format(number) }),
    discard: (number: number) =>
      number === 1 ? t("count.discard.one") : t("count.discard.many", { number: format(number) }),
    unmodified: (number: number) =>
      number === 1
        ? t("count.unmodified.one")
        : t("count.unmodified.many", { number: format(number) }),
  };
}

export function useDates() {
  const { locale } = useLanguage();
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const moment = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  return {
    day: (at: string) => day.format(new Date(at)),
    moment: (at: string) => moment.format(new Date(at)),
  };
}
