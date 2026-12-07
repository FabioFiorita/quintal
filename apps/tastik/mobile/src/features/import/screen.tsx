import { ImportRoute, ImportRow, type ImportCount, type ImportWords } from "@quintal/import/mobile";
import { importV4DataMutationOptions, TastikApiError, useTastikClient } from "@tastik/client";
import type { V4ImportReceipt } from "@tastik/contracts";
import { calendarDays, numbers, type Translate } from "@tastik/i18n";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import type { OldTastikSummary } from "./clean.ts";
import { useTastikImport } from "./offer.ts";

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
  { lists, items, tags }: Pick<OldTastikSummary, "lists" | "items" | "tags">,
): ImportCount[] {
  return [
    { label: t("import.lists"), value: number(lists) },
    { label: t("import.items"), value: number(items) },
    ...(tags > 0 ? [{ label: t("import.tags"), value: number(tags) }] : []),
  ];
}

function receiptCounts(t: Translate, number: (value: number) => string, receipt: V4ImportReceipt) {
  return counts(t, number, {
    lists: receipt.listsCount,
    items: receipt.itemsCount,
    tags: receipt.tagsCount,
  });
}

function failureCode(error: unknown) {
  if (error instanceof TastikApiError) return error.body.error;
  return "unreachable";
}

export function ImportScreen() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const client = useTastikClient();
  const importing = useTastikImport({ enabled: true });
  const send = useMutation({ ...importV4DataMutationOptions(client), networkMode: "always" });
  const number = numbers(locale);
  const day = calendarDays(locale);
  return (
    <ImportRoute
      importing={importing}
      words={importWords(t, number)}
      summary={(summary) => counts(t, number, summary)}
      note={(summary) => (summary.shared > 0 ? t("import.sharedNote") : undefined)}
      receiptView={(receipt) =>
        receipt
          ? { counts: receiptCounts(t, number, receipt), importedOn: day(receipt.importedAt) }
          : undefined
      }
      send={async (payload) => {
        const result = await send.mutateAsync(payload);
        return {
          alreadyImported: result.alreadyImported,
          importedOn: day(result.importedAt),
          counts: receiptCounts(t, number, result),
        };
      }}
      record={(event) => analytics.import(event)}
      failureCode={failureCode}
    />
  );
}

export function ImportSection() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { offer, receipt } = useTastikImport({ enabled: true });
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
      importedOn={importedAt ? calendarDays(locale)(importedAt) : undefined}
      onOpen={() => router.navigate("/import")}
    />
  );
}
