import {
  ActionScreen,
  InfoRow,
  Loading,
  MainAction,
  Rows,
  SecondaryAction,
  Text,
  WaitingBar,
} from "@quintal/ui/mobile";
import { useState } from "react";
import { View } from "react-native";
import type { ImportReport, ImportScreenState } from "../client/offer.ts";
import { useImportLanguage } from "./language.ts";
import type { ImportCount, LaterWords } from "./old-app.ts";

export interface ImportReceiptView {
  readonly counts: readonly ImportCount[];
  readonly importedOn: string;
}

export interface ImportSent extends ImportReceiptView {
  readonly alreadyImported: boolean;
}

export function ImportScreen({
  state,
  later,
  summary,
  report,
  note,
  olderLater = false,
  receipt,
  send,
  onNotNow,
  onDone,
}: {
  state: ImportScreenState;
  later?: LaterWords;
  summary: readonly ImportCount[];
  report?: ImportReport;
  note?: string;
  olderLater?: boolean;
  receipt?: ImportReceiptView;
  send: () => Promise<ImportSent>;
  onNotNow: () => void;
  onDone: () => void;
}) {
  const { t } = useImportLanguage();
  const older = olderLater ? later?.olderLater : undefined;
  const [step, setStep] = useState<Step>({ kind: "asking" });
  function bringIn() {
    setStep({ kind: "sending" });
    send().then(
      (sent) => setStep({ kind: "sent", sent }),
      () => setStep({ kind: "failed" }),
    );
  }

  if (step.kind === "sending") {
    return (
      <ActionScreen>
        <Message title={t("import.bringing")} body={t("import.bringingBody")} />
        <WaitingBar label={t("import.bringing")} expected={expectedSend} />
        <Counts counts={summary} />
      </ActionScreen>
    );
  }

  if (step.kind === "sent") {
    const { sent } = step;
    return (
      <ActionScreen>
        {sent.alreadyImported ? (
          <Message
            title={t("import.receiptTitle")}
            body={t("import.receiptBody", { date: sent.importedOn })}
          />
        ) : (
          <Message title={t("import.doneTitle")} body={t("import.doneBody")} />
        )}
        <Counts counts={sent.counts} />
        {sent.alreadyImported ? null : <Notes sent report={report} note={note} older={older} />}
        <MainAction label={t("import.continue")} onPress={onDone} />
      </ActionScreen>
    );
  }

  if (step.kind === "failed") {
    return (
      <ActionScreen>
        <Message title={t("import.failedTitle")} body={t("import.failedBody")} />
        <MainAction label={t("import.tryAgain")} onPress={bringIn} />
        <SecondaryAction label={t("import.notNow")} onPress={onNotNow} />
      </ActionScreen>
    );
  }

  if (state === "receipt") {
    if (!receipt) return <Loading label={t("import.receiptTitle")} />;
    return (
      <ActionScreen>
        <Message
          title={t("import.receiptTitle")}
          body={t("import.receiptBody", { date: receipt.importedOn })}
        />
        <Counts counts={receipt.counts} />
        {older ? <Text variant="quiet">{older}</Text> : null}
        <MainAction label={t("import.continue")} onPress={onDone} />
      </ActionScreen>
    );
  }

  if (state === "waiting") {
    if (!later) throw new Error("Old data that waits needs the app's words for later.");
    return (
      <ActionScreen>
        <Message title={later.title} body={later.body} />
        <Counts counts={summary} />
        <MainAction label={t("import.continue")} onPress={onDone} />
      </ActionScreen>
    );
  }

  return (
    <ActionScreen>
      <Message title={t("import.offerTitle")} body={t("import.offerBody")} />
      <Counts counts={summary} />
      <Notes report={report} note={note} older={older} />
      <MainAction label={t("import.bringIn")} onPress={bringIn} />
      <SecondaryAction label={t("import.notNow")} onPress={onNotNow} />
    </ActionScreen>
  );
}

export function Counts({ counts }: { counts: readonly ImportCount[] }) {
  const { locale } = useImportLanguage();
  const number = new Intl.NumberFormat(locale);
  if (counts.length === 0) return null;
  return (
    <Rows>
      {counts.map(({ label, value }) => (
        <InfoRow key={label} label={label} value={number.format(value)} />
      ))}
    </Rows>
  );
}

function Notes({
  sent = false,
  report,
  note,
  older,
}: {
  sent?: boolean;
  report: ImportReport | undefined;
  note: string | undefined;
  older: string | undefined;
}) {
  const { t, locale } = useImportLanguage();
  const adjusted = report?.adjusted ?? 0;
  const leftBehind = report?.leftBehind ?? 0;
  if (adjusted === 0 && leftBehind === 0 && !note && !older) return null;
  const number = new Intl.NumberFormat(locale);
  function adjustedText() {
    const values = { number: number.format(adjusted) };
    if (sent) return adjusted === 1 ? t("import.adjustedOne") : t("import.adjusted", values);
    return adjusted === 1 ? t("import.willAdjustOne") : t("import.willAdjust", values);
  }
  function leftBehindText() {
    const values = { number: number.format(leftBehind) };
    if (sent) return leftBehind === 1 ? t("import.leftBehindOne") : t("import.leftBehind", values);
    return leftBehind === 1 ? t("import.willLeaveBehindOne") : t("import.willLeaveBehind", values);
  }
  return (
    <View className="gap-2">
      {adjusted > 0 ? <Text variant="quiet">{adjustedText()}</Text> : null}
      {leftBehind > 0 ? <Text variant="quiet">{leftBehindText()}</Text> : null}
      {note ? <Text variant="quiet">{note}</Text> : null}
      {older ? <Text variant="quiet">{older}</Text> : null}
    </View>
  );
}

function Message({ title, body }: { title: string; body: string }) {
  return (
    <View className="gap-2">
      <Text variant="title">{title}</Text>
      <Text>{body}</Text>
    </View>
  );
}

const expectedSend = 4000;

type Step =
  | { kind: "asking" }
  | { kind: "sending" }
  | { kind: "sent"; sent: ImportSent }
  | { kind: "failed" };
