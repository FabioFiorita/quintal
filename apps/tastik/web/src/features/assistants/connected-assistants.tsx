import { dayMonthAndYear } from "@quintal/i18n/days";
import { useConnectedAssistants, useDisconnectAssistant, useIsOffline } from "@tastik/client";
import type { ConnectedAssistant } from "@tastik/contracts";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { Button } from "@quintal/ui/web";
import { RetryNote } from "../../retry-note.tsx";
import { FailureNote } from "../failure-note.tsx";

export function ConnectedAssistants() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const assistants = useConnectedAssistants();
  let content;
  if (assistants.isPending) {
    content = (
      <p role="status" className="text-sm text-muted-foreground">
        {t(offline ? "offline.notSaved" : "assistants.loading")}
      </p>
    );
  } else if (assistants.data === undefined) {
    content = (
      <RetryNote message={t("assistants.loadFailure")} onRetry={() => void assistants.refetch()} />
    );
  } else if (assistants.data.length === 0) {
    content = <p className="text-sm text-muted-foreground">{t("assistants.empty")}</p>;
  } else {
    content = (
      <ul aria-label={t("assistants.title")} className="grid">
        {assistants.data.map((assistant) => (
          <AssistantRow key={assistant.id} assistant={assistant} />
        ))}
      </ul>
    );
  }
  return <div className="grid gap-2 px-4 py-3.5">{content}</div>;
}

function AssistantRow({ assistant }: { assistant: ConnectedAssistant }) {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const disconnection = useDisconnectAssistant();
  const [confirming, setConfirming] = useState(false);
  const name = assistant.clientName ?? t("assistants.unnamed");

  function disconnect() {
    return disconnection
      .mutateAsync(assistant.id)
      .then(() => analytics.record("assistant_disconnected", {}))
      .catch(() => undefined);
  }

  return (
    <li className="grid gap-1 border-b py-3 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="grid min-w-0 flex-1 basis-48">
          <span className="break-words">{name}</span>
          <span className="text-sm text-muted-foreground">
            {t(`assistants.scope.${assistant.scope}`)}
          </span>
          <span className="text-sm text-muted-foreground">
            {t("assistants.connectedOn", { date: dayMonthAndYear(locale, assistant.connectedAt) })}
          </span>
        </div>
        <Button
          variant="outline"
          type="button"
          aria-label={t("assistants.disconnectNamed", { name })}
          loading={disconnection.isPending}
          onClick={() => setConfirming(true)}
        >
          {t("assistants.disconnect")}
        </Button>
      </div>
      <FailureNote failure={disconnection.error} />
      <Confirm
        open={confirming}
        onOpenChange={setConfirming}
        title={t("assistants.disconnectTitle", { name })}
        description={t("assistants.disconnectDetail")}
        confirm={t("assistants.disconnect")}
        cancel={t("list.cancel")}
        onConfirm={disconnect}
      />
    </li>
  );
}
