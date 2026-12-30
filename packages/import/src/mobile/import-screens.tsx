import { dayMonthAndYear } from "@quintal/i18n/days";
import type { EventAnalytics } from "@quintal/integrations/analytics";
import type { ErrorReporting } from "@quintal/integrations/mobile";
import { Loading, useWhenReady } from "@quintal/ui/mobile";
import { useMutation } from "@tanstack/react-query";
import { Redirect, useRouter } from "expo-router";
import { useState, type ComponentType } from "react";
import type { ImportOnDevice } from "../client/device.ts";
import type { ImportAnswer } from "../client/offer.ts";
import type { importEventSchemas } from "../contracts/events.ts";
import type { OldAppData } from "../device/old-app-data.ts";
import { ImportRow } from "./import-row.tsx";
import { ImportScreen } from "./import-screen.tsx";
import { useImportLanguage } from "./language.ts";
import type { AfterSending, ImportReceipt, OldApp } from "./old-app.ts";
import { useImportOffer } from "./use-import-offer.ts";
import { useLeaveImport } from "./use-leave-import.ts";
import { WelcomeBackFlow, type WelcomeBackProps } from "./welcome-back.tsx";

export interface ImportScreensOptions<
  Payload,
  Summary,
  Receipt extends ImportReceipt,
  Key extends readonly unknown[],
> {
  product: {
    useSession: () => {
      readonly data: { readonly account: { readonly id: string } } | null | undefined;
      readonly isPending: boolean;
    };
    refusal: (error: unknown) => { readonly error: string } | undefined;
  };
  useIntegrations: () => {
    readonly analytics: EventAnalytics<typeof importEventSchemas>;
    readonly reporting: ErrorReporting;
    readonly oldAppData: OldAppData;
    readonly importDevice: ImportOnDevice;
  };
  useOldApp: () => OldApp<Payload, Summary, Receipt, Key>;
  useAfterSending?: () => AfterSending<Payload, Summary, Receipt>;
}

interface LastStepProps {
  onDone: () => void;
}

export function importScreens<
  Payload,
  Summary,
  Receipt extends ImportReceipt,
  Key extends readonly unknown[],
>({
  product,
  useIntegrations,
  useOldApp,
  useAfterSending = () => ({}),
}: ImportScreensOptions<Payload, Summary, Receipt, Key>) {
  function useImport({ enabled }: { enabled: boolean }) {
    const { oldAppData, importDevice, reporting, analytics } = useIntegrations();
    const { find, receipt } = useOldApp();
    const session = product.useSession();
    const offer = useImportOffer({
      accountId: enabled ? session.data?.account.id : undefined,
      find: () =>
        find(oldAppData).catch((error: unknown) => {
          reporting.report(error, { where: "app", fatal: false });
          throw error;
        }),
      device: importDevice,
      receipt,
      record: ({ event, properties }) => analytics.record(event, properties),
    });
    return { ...offer, checking: offer.checking || (enabled && session.isPending) };
  }

  function useReceiptView() {
    const { locale } = useImportLanguage();
    const { counts, received } = useOldApp();
    return (receipt: Receipt) => ({
      counts: counts(received(receipt)),
      importedOn: dayMonthAndYear(locale, receipt.importedAt),
    });
  }

  function ImportView({ LastStep }: { LastStep?: ComponentType<LastStepProps> | undefined }) {
    const { t } = useImportLanguage();
    const { analytics } = useIntegrations();
    const { offer, found, receipt, checking, remember } = useImport({ enabled: true });
    const { send, counts, note, later } = useOldApp();
    const { onSent, onContinue } = useAfterSending();
    const receiptView = useReceiptView();
    const sending = useMutation({ ...send, networkMode: "always" });
    const { leaving, leave } = useLeaveImport({ offered: offer.opens !== null, remember });
    const [last, setLast] = useState<{
      Step: ComponentType<LastStepProps>;
      answer: ImportAnswer;
    }>();
    const state = offer.screen;
    useWhenReady(state === null ? undefined : "shown", () => {
      if (state) analytics.record("import_offered", { state });
    });
    const ready = found?.kind === "ready" ? found : undefined;
    const finish = (answer: ImportAnswer) => {
      if (ready && sending.isSuccess) onContinue?.(ready.payload);
      leave(answer);
    };
    if (last) return <last.Step onDone={() => finish(last.answer)} />;
    if (checking) return <Loading label={t("import.offerTitle")} />;
    if (state === null) return leaving ? null : <Redirect href="/" />;
    const summary = found && found.kind !== "none" ? found.summary : null;
    const answered = (answer: ImportAnswer) => {
      if (LastStep && offer.opens !== null) setLast({ Step: LastStep, answer });
      else finish(answer);
    };
    const bringIn = () => {
      if (!ready) return Promise.reject(new Error("There is nothing on this phone to bring in."));
      analytics.record("import_started", {});
      return sending.mutateAsync(ready.payload).then(
        async (result) => {
          const { alreadyImported } = result;
          if (!alreadyImported) await onSent?.(result, ready);
          analytics.record("import_completed", {
            already_imported: alreadyImported,
            adjusted: alreadyImported ? 0 : ready.report.adjusted,
            left_behind: alreadyImported ? 0 : ready.report.leftBehind,
          });
          return { alreadyImported, ...receiptView(result) };
        },
        (error: unknown) => {
          const code = product.refusal(error)?.error ?? "unreachable";
          analytics.record("import_failed", { code });
          throw error;
        },
      );
    };
    return (
      <ImportScreen
        state={state}
        later={later}
        summary={summary === null ? [] : counts(summary)}
        report={ready?.report}
        note={summary === null ? undefined : note?.(summary)}
        olderLater={ready?.olderLater}
        receipt={receipt ? receiptView(receipt) : undefined}
        send={bringIn}
        onNotNow={() => {
          analytics.record("import_declined", {});
          answered("not-now");
        }}
        onDone={() => answered(state === "waiting" ? "not-now" : "seen")}
      />
    );
  }

  function SectionView() {
    const { locale } = useImportLanguage();
    const router = useRouter();
    const { offer, receipt } = useImport({ enabled: true });
    const { later } = useOldApp();
    return (
      <ImportRow
        row={offer.row}
        later={later}
        importedOn={receipt ? dayMonthAndYear(locale, receipt.importedAt) : undefined}
        onOpen={() => router.navigate("/import")}
      />
    );
  }

  function WelcomeBackView(props: WelcomeBackProps) {
    const { found } = useImport({ enabled: false });
    const { counts, later } = useOldApp();
    const summary = found && found.kind !== "none" ? found.summary : null;
    return (
      <WelcomeBackFlow
        counts={summary === null ? [] : counts(summary)}
        later={found?.kind === "waiting" ? later : undefined}
        {...props}
      />
    );
  }

  return {
    ImportScreen: ImportView,
    ImportSection: SectionView,
    WelcomeBack: WelcomeBackView,
    useImport,
  };
}
