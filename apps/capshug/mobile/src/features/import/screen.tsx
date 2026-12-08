import {
  CapshugApiError,
  importLegacyDataMutationOptions,
  useCapshugClient,
} from "@capshug/client";
import type { LegacyImportReceipt } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { ImportRoute, ImportRow, type ImportCount, type ImportWords } from "@quintal/import/mobile";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { useAskForReminders } from "../reminders/permission.ts";
import type { OldCapshugSummary } from "./clean.ts";
import { useCapshugImport } from "./offer.ts";

function importWords(t: Translate, number: (value: number) => string): ImportWords {
  return {
    offerTitle: t("import.offerTitle"),
    offerBody: t("import.offerBody"),
    bringIn: t("import.bringIn"),
    notNow: t("import.notNow"),
    bringing: t("import.bringing"),
    doneTitle: t("import.doneTitle"),
    doneBody: t("import.doneBody"),
    failedTitle: t("import.failedTitle"),
    failedBody: t("import.failedBody"),
    tryAgain: t("import.tryAgain"),
    continue: t("import.continue"),
    waitingTitle: t("import.waitingTitle"),
    waitingBody: t("import.waitingBody"),
    receiptTitle: t("import.receiptTitle"),
    receiptBody: (date) => t("import.receiptBody", { date }),
    adjusted: (count) =>
      count === 1 ? t("import.adjustedOne") : t("import.adjusted", { number: number(count) }),
    leftBehind: (count) =>
      count === 1 ? t("import.leftBehindOne") : t("import.leftBehind", { number: number(count) }),
    olderLater: t("import.olderLater"),
  };
}

function counts(
  t: Translate,
  number: (value: number) => string,
  { medicines, doses, refills, badges }: OldCapshugSummary,
): ImportCount[] {
  return [
    { label: t("import.medicines"), value: number(medicines) },
    { label: t("import.doses"), value: number(doses) },
    ...(refills > 0 ? [{ label: t("import.refills"), value: number(refills) }] : []),
    ...(badges > 0 ? [{ label: t("import.badges"), value: number(badges) }] : []),
  ];
}

function receiptCounts(
  t: Translate,
  number: (value: number) => string,
  receipt: LegacyImportReceipt,
) {
  return counts(t, number, {
    medicines: receipt.medicinesCount,
    doses: receipt.dosesCount,
    refills: receipt.refillsCount,
    badges: receipt.badgesCount,
  });
}

function formats(locale: Locale) {
  const numberFormat = new Intl.NumberFormat(locale);
  const dayFormat = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return {
    number: (value: number) => numberFormat.format(value),
    day: (instant: string) => dayFormat.format(new Date(instant)),
  };
}

function failureCode(error: unknown) {
  if (error instanceof CapshugApiError) return error.body.error;
  return "unreachable";
}

export function ImportScreen() {
  const { t, locale } = useLanguage();
  const { analytics, notifications, reporting } = useIntegrations();
  const client = useCapshugClient();
  const importing = useCapshugImport({ enabled: true });
  const send = useMutation({ ...importLegacyDataMutationOptions(client), networkMode: "always" });
  const askForReminders = useAskForReminders();
  const { number, day } = formats(locale);
  return (
    <ImportRoute
      importing={importing}
      words={importWords(t, number)}
      summary={(summary) => counts(t, number, summary)}
      receiptView={(receipt) =>
        receipt
          ? { counts: receiptCounts(t, number, receipt), importedOn: day(receipt.importedAt) }
          : undefined
      }
      send={async (payload) => {
        const result = await send.mutateAsync(payload);
        await notifications.clearOldAppReminders().catch((error: unknown) => {
          reporting.report(error, { where: "app", fatal: false });
        });
        return {
          alreadyImported: result.alreadyImported,
          importedOn: day(result.importedAt),
          counts: receiptCounts(t, number, result),
        };
      }}
      onContinueAfterSend={(payload) =>
        void askForReminders(payload.medicines.flatMap(({ schedules }) => schedules))
      }
      record={(event) => analytics.import(event)}
      failureCode={failureCode}
    />
  );
}

export function ImportSection() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { offer, receipt } = useCapshugImport({ enabled: true });
  const importedAt = receipt?.importedAt;
  return (
    <ImportRow
      row={offer.row}
      words={{
        section: t("import.section"),
        offer: t("import.row"),
        offerDetail: t("import.rowDetail"),
        waiting: t("import.rowWaiting"),
        waitingDetail: t("import.rowWaitingDetail"),
        imported: t("import.rowImported"),
      }}
      importedOn={importedAt ? formats(locale).day(importedAt) : undefined}
      onOpen={() => router.navigate("/import")}
    />
  );
}
