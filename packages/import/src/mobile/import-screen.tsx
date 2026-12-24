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

export interface ImportCount {
  readonly label: string;
  readonly value: string;
}

export interface ImportReceiptView {
  readonly counts: readonly ImportCount[];
  readonly importedOn: string;
}

export interface ImportSent extends ImportReceiptView {
  readonly alreadyImported: boolean;
}

export interface ImportWords {
  readonly offerTitle: string;
  readonly offerBody: string;
  readonly bringIn: string;
  readonly notNow: string;
  readonly bringing: string;
  readonly bringingBody: string;
  readonly doneTitle: string;
  readonly doneBody: string;
  readonly failedTitle: string;
  readonly failedBody: string;
  readonly tryAgain: string;
  readonly continue: string;
  readonly waitingTitle?: string;
  readonly waitingBody?: string;
  readonly receiptTitle: string;
  readonly receiptBody: (importedOn: string) => string;
  readonly adjusted: (count: number) => string;
  readonly leftBehind: (count: number) => string;
  readonly olderLater?: string;
}

export interface ImportScreenEvents {
  onStarted?: () => void;
  onCompleted?: (sent: ImportSent) => void;
  onFailed?: (error: unknown) => void;
}

export function ImportScreen({
  state,
  words,
  summary,
  report,
  note,
  olderLater = false,
  receipt,
  send,
  onNotNow,
  onDone,
  events = {},
}: {
  state: ImportScreenState;
  words: ImportWords;
  summary: readonly ImportCount[];
  report?: ImportReport;
  note?: string;
  olderLater?: boolean;
  receipt?: ImportReceiptView;
  send: () => Promise<ImportSent>;
  onNotNow: () => void;
  onDone: () => void;
  events?: ImportScreenEvents;
}) {
  const [step, setStep] = useState<Step>({ kind: "asking" });

  function bringIn() {
    setStep({ kind: "sending" });
    events.onStarted?.();
    send().then(
      (sent) => {
        setStep({ kind: "sent", sent });
        events.onCompleted?.(sent);
      },
      (error: unknown) => {
        setStep({ kind: "failed" });
        events.onFailed?.(error);
      },
    );
  }

  if (step.kind === "sending") {
    return (
      <ActionScreen>
        <Message title={words.bringing} body={words.bringingBody} />
        <WaitingBar label={words.bringing} expected={expectedSend} />
        <Counts counts={summary} />
      </ActionScreen>
    );
  }

  if (step.kind === "sent") {
    const { sent } = step;
    return (
      <ActionScreen>
        {sent.alreadyImported ? (
          <Message title={words.receiptTitle} body={words.receiptBody(sent.importedOn)} />
        ) : (
          <Message title={words.doneTitle} body={words.doneBody} />
        )}
        <Counts counts={sent.counts} />
        {sent.alreadyImported ? null : (
          <Notes words={words} report={report} note={note} olderLater={olderLater} />
        )}
        <MainAction label={words.continue} onPress={onDone} />
      </ActionScreen>
    );
  }

  if (step.kind === "failed") {
    return (
      <ActionScreen>
        <Message title={words.failedTitle} body={words.failedBody} />
        <MainAction label={words.tryAgain} onPress={bringIn} />
        <SecondaryAction label={words.notNow} onPress={onNotNow} />
      </ActionScreen>
    );
  }

  if (state === "receipt") {
    if (!receipt) return <Loading label={words.receiptTitle} />;
    return (
      <ActionScreen>
        <Message title={words.receiptTitle} body={words.receiptBody(receipt.importedOn)} />
        <Counts counts={receipt.counts} />
        <Notes words={words} report={undefined} note={undefined} olderLater={olderLater} />
        <MainAction label={words.continue} onPress={onDone} />
      </ActionScreen>
    );
  }

  if (state === "waiting") {
    if (!words.waitingTitle || !words.waitingBody) return null;
    return (
      <ActionScreen>
        <Message title={words.waitingTitle} body={words.waitingBody} />
        <Counts counts={summary} />
        <MainAction label={words.continue} onPress={onDone} />
      </ActionScreen>
    );
  }

  return (
    <ActionScreen>
      <Message title={words.offerTitle} body={words.offerBody} />
      <Counts counts={summary} />
      <Notes words={words} report={report} note={note} olderLater={olderLater} />
      <MainAction label={words.bringIn} onPress={bringIn} />
      <SecondaryAction label={words.notNow} onPress={onNotNow} />
    </ActionScreen>
  );
}

function Counts({ counts }: { counts: readonly ImportCount[] }) {
  if (counts.length === 0) return null;
  return (
    <Rows>
      {counts.map(({ label, value }) => (
        <InfoRow key={label} label={label} value={value} />
      ))}
    </Rows>
  );
}

function Notes({
  words,
  report,
  note,
  olderLater,
}: {
  words: ImportWords;
  report: ImportReport | undefined;
  note: string | undefined;
  olderLater: boolean;
}) {
  const adjusted = report?.adjusted ?? 0;
  const leftBehind = report?.leftBehind ?? 0;
  if (adjusted === 0 && leftBehind === 0 && !note && !olderLater) return null;
  return (
    <View className="gap-2">
      {adjusted > 0 ? <Text variant="quiet">{words.adjusted(adjusted)}</Text> : null}
      {leftBehind > 0 ? <Text variant="quiet">{words.leftBehind(leftBehind)}</Text> : null}
      {note ? <Text variant="quiet">{note}</Text> : null}
      {olderLater ? <Text variant="quiet">{words.olderLater}</Text> : null}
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
