import {
  ImportRow,
  ImportScreen as SharedImportScreen,
  type ImportCount,
  type ImportWords,
} from "@quintal/import/mobile";
import { importV4DataMutationOptions, TastikApiError, useTastikClient } from "@tastik/client";
import type { V4ImportReceipt } from "@tastik/contracts";
import { calendarDays, numbers, type Translate } from "@tastik/i18n";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { Loading, useLanguage, useReportOnce, useWhenReady } from "../../ui/index.ts";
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
  const router = useRouter();
  const { analytics } = useIntegrations();
  const client = useTastikClient();
  const { offer, found, receipt, checking, remember } = useTastikImport({ enabled: true });
  const send = useMutation({ ...importV4DataMutationOptions(client), networkMode: "always" });
  const number = numbers(locale);
  const day = calendarDays(locale);
  const [leaving, setLeaving] = useState(false);
  const state = offer.screen;
  useReportOnce(state === null ? null : "shown", (shown) => {
    if (shown && state) analytics.import({ event: "import_offered", properties: { state } });
  });
  useWhenReady(!checking && state === null && !leaving ? "/" : undefined, (home) =>
    router.replace(home),
  );
  if (checking) return <Loading label={t("import.offerTitle")} />;
  if (state === null) return null;
  const held = found && found.kind !== "none" ? found : undefined;
  const report = held?.kind === "ready" ? held.report : undefined;
  const leave = (answer: "not-now" | "seen") => {
    setLeaving(true);
    void remember(answer).then(() => router.replace("/"));
  };
  return (
    <SharedImportScreen
      state={state}
      words={importWords(t, number)}
      summary={held ? counts(t, number, held.summary) : []}
      report={report}
      note={held && held.summary.shared > 0 ? t("import.sharedNote") : undefined}
      receipt={
        receipt
          ? { counts: receiptCounts(t, number, receipt), importedOn: day(receipt.importedAt) }
          : undefined
      }
      send={async () => {
        if (held?.kind !== "ready") throw new Error("There is nothing on this phone to bring in.");
        const result = await send.mutateAsync(held.payload);
        return {
          alreadyImported: result.alreadyImported,
          importedOn: day(result.importedAt),
          counts: receiptCounts(t, number, result),
        };
      }}
      onNotNow={() => {
        analytics.import({ event: "import_declined", properties: {} });
        leave("not-now");
      }}
      onDone={() => leave(state === "waiting" ? "not-now" : "seen")}
      events={{
        onStarted: () => analytics.import({ event: "import_started", properties: {} }),
        onCompleted: (sent) =>
          analytics.import({
            event: "import_completed",
            properties: {
              already_imported: sent.alreadyImported,
              adjusted: sent.alreadyImported ? 0 : (report?.adjusted ?? 0),
              left_behind: sent.alreadyImported ? 0 : (report?.leftBehind ?? 0),
            },
          }),
        onFailed: (error) =>
          analytics.import({ event: "import_failed", properties: { code: failureCode(error) } }),
      }}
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
