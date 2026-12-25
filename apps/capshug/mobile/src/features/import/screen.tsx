import { dayMonthAndYear } from "@quintal/i18n/days";
import { refusal, importLegacyDataMutationOptions, useCapshugClient } from "@capshug/client";
import { hasImportedMedicines, type LegacyImportReceipt } from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import { ImportRoute, ImportRow, type ImportCount, type ImportWords } from "@quintal/import/mobile";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { useRememberImportHere } from "../reminders/old-reminders.ts";
import { useAskForReminders } from "../reminders/permission.ts";
import type { OldCapshugSummary } from "./clean.ts";
import { useCapshugImport } from "./offer.ts";

function offerNotes(
  t: Translate,
  number: (value: number) => string,
): Pick<ImportWords, "adjusted" | "leftBehind"> {
  return {
    adjusted: (count) =>
      count === 1 ? t("import.willAdjustOne") : t("import.willAdjust", { number: number(count) }),
    leftBehind: (count) =>
      count === 1
        ? t("import.willLeaveBehindOne")
        : t("import.willLeaveBehind", { number: number(count) }),
  };
}

function sentNotes(
  t: Translate,
  number: (value: number) => string,
): Pick<ImportWords, "adjusted" | "leftBehind"> {
  return {
    adjusted: (count) =>
      count === 1 ? t("import.adjustedOne") : t("import.adjusted", { number: number(count) }),
    leftBehind: (count) =>
      count === 1 ? t("import.leftBehindOne") : t("import.leftBehind", { number: number(count) }),
  };
}

function importWords(
  t: Translate,
  number: (value: number) => string,
  { sent }: { sent: boolean },
): ImportWords {
  return {
    offerTitle: t("import.offerTitle"),
    offerBody: t("import.offerBody"),
    bringIn: t("import.bringIn"),
    notNow: t("import.notNow"),
    bringing: t("import.bringing"),
    bringingBody: t("import.bringingBody"),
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
    ...(sent ? sentNotes(t, number) : offerNotes(t, number)),
    olderLater: t("import.olderLater"),
  };
}

export function importCounts(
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
  return importCounts(t, number, {
    medicines: receipt.medicinesCount,
    doses: receipt.dosesCount,
    refills: receipt.refillsCount,
    badges: receipt.badgesCount,
  });
}

function failureCode(error: unknown) {
  return refusal(error)?.error ?? "unreachable";
}

export function ImportScreen() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const client = useCapshugClient();
  const importing = useCapshugImport({ enabled: true });
  const send = useMutation({ ...importLegacyDataMutationOptions(client), networkMode: "always" });
  const rememberImportHere = useRememberImportHere();
  const askForReminders = useAskForReminders();
  const numberFormat = new Intl.NumberFormat(locale);
  const number = (value: number) => numberFormat.format(value);
  return (
    <ImportRoute
      importing={importing}
      words={importWords(t, number, { sent: send.isSuccess })}
      summary={(summary) => importCounts(t, number, summary)}
      receiptView={(receipt) =>
        receipt
          ? {
              counts: receiptCounts(t, number, receipt),
              importedOn: dayMonthAndYear(locale, receipt.importedAt),
            }
          : undefined
      }
      send={async (payload) => {
        const result = await send.mutateAsync(payload);
        const source = importing.found;
        if (
          !result.alreadyImported &&
          hasImportedMedicines(result) &&
          source?.kind === "ready" &&
          !source.olderLater &&
          source.summary.missingMedicines === undefined
        ) {
          await rememberImportHere();
        }
        return {
          alreadyImported: result.alreadyImported,
          importedOn: dayMonthAndYear(locale, result.importedAt),
          counts: receiptCounts(t, number, result),
        };
      }}
      onContinueAfterSend={(payload) => void askForReminders(payload.medicines)}
      record={({ event, properties }) => analytics.record(event, properties)}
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
        offer: t("import.row"),
        offerDetail: t("import.rowDetail"),
        waiting: t("import.rowWaiting"),
        waitingDetail: t("import.rowWaitingDetail"),
        imported: t("import.rowImported"),
      }}
      importedOn={importedAt ? dayMonthAndYear(locale, importedAt) : undefined}
      onOpen={() => router.navigate("/import")}
    />
  );
}
