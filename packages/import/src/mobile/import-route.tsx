import { Loading, useReportOnce, useWhenReady } from "@quintal/ui/mobile";
import { useRouter } from "expo-router";
import { useState } from "react";
import type { ImportAnswer } from "../client/offer.ts";
import type { ImportEvent } from "../contracts/events.ts";
import {
  ImportScreen,
  type ImportCount,
  type ImportReceiptView,
  type ImportSent,
  type ImportWords,
} from "./import-screen.tsx";
import type { useImportOffer } from "./use-import-offer.ts";

type ImportOfferState<Payload, Summary, Receipt> = ReturnType<
  typeof useImportOffer<Payload, Summary, Receipt, readonly unknown[]>
>;

export function ImportRoute<Payload, Summary, Receipt>({
  importing: { offer, found, receipt, checking, remember },
  words,
  summary,
  note,
  receiptView,
  send,
  onContinueAfterSend,
  record,
  failureCode,
}: {
  importing: ImportOfferState<Payload, Summary, Receipt>;
  words: ImportWords;
  summary: (summary: Summary) => ImportCount[];
  note?: (summary: Summary) => string | undefined;
  receiptView: (receipt: Receipt) => ImportReceiptView | undefined;
  send: (payload: Payload) => Promise<ImportSent>;
  onContinueAfterSend?: (payload: Payload) => void;
  record: (event: ImportEvent) => void;
  failureCode: (error: unknown) => string;
}) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [sent, setSent] = useState<{ payload: Payload }>();
  const state = offer.screen;
  useReportOnce(state === null ? null : "shown", (shown) => {
    if (shown && state) record({ event: "import_offered", properties: { state } });
  });
  useWhenReady(!checking && state === null && !leaving ? "home" : undefined, () =>
    router.replace("/"),
  );
  useWhenReady(leaving && offer.opens === null ? "left" : undefined, () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  });
  if (checking) return <Loading label={words.offerTitle} />;
  if (state === null) return null;
  const held = found && found.kind !== "none" ? found : undefined;
  const counted = held && held.summary !== null ? held.summary : undefined;
  const report = held?.kind === "ready" ? held.report : undefined;
  const leave = (answer: ImportAnswer) => {
    setLeaving(true);
    void remember(answer);
  };
  return (
    <ImportScreen
      state={state}
      words={words}
      summary={counted === undefined ? [] : summary(counted)}
      report={report}
      note={counted === undefined ? undefined : note?.(counted)}
      olderLater={held?.kind === "ready" && held.olderLater}
      receipt={receipt === undefined ? undefined : receiptView(receipt)}
      send={() => {
        if (held?.kind !== "ready") {
          return Promise.reject(new Error("There is nothing on this phone to bring in."));
        }
        const { payload } = held;
        return send(payload).then((result) => {
          setSent({ payload });
          return result;
        });
      }}
      onNotNow={() => {
        record({ event: "import_declined", properties: {} });
        leave("not-now");
      }}
      onDone={() => {
        if (sent) onContinueAfterSend?.(sent.payload);
        leave(state === "waiting" ? "not-now" : "seen");
      }}
      events={{
        onStarted: () => record({ event: "import_started", properties: {} }),
        onCompleted: (sent) =>
          record({
            event: "import_completed",
            properties: {
              already_imported: sent.alreadyImported,
              adjusted: sent.alreadyImported ? 0 : (report?.adjusted ?? 0),
              left_behind: sent.alreadyImported ? 0 : (report?.leftBehind ?? 0),
            },
          }),
        onFailed: (error) =>
          record({ event: "import_failed", properties: { code: failureCode(error) } }),
      }}
    />
  );
}
