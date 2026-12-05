import { useConnectedAssistants, useDisconnectAssistant, useIsOffline } from "@tastik/client";
import type { ConnectedAssistant } from "@tastik/contracts";
import { calendarDays } from "@tastik/i18n";
import { useState } from "react";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { saveFailure } from "../saving.ts";
import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button } from "@quintal/ui/shadcn/button";
import { Card, CardContent, CardHeader, CardTitle } from "@quintal/ui/shadcn/card";

export function ConnectedAssistants() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const assistants = useConnectedAssistants();
  let content;
  if (assistants.isPending) {
    content = (
      <p role="status" className="text-muted-foreground">
        {t(offline ? "offline.notSaved" : "assistants.loading")}
      </p>
    );
  } else if (assistants.data === undefined) {
    content = (
      <Alert variant="destructive">
        <AlertDescription>{t("assistants.loadFailure")}</AlertDescription>
        <AlertAction>
          <Button size="sm" type="button" onClick={() => void assistants.refetch()}>
            {t("app.retry")}
          </Button>
        </AlertAction>
      </Alert>
    );
  } else if (assistants.data.length === 0) {
    content = <p className="text-muted-foreground">{t("assistants.empty")}</p>;
  } else {
    content = (
      <ul aria-label={t("assistants.title")} className="grid">
        {assistants.data.map((assistant) => (
          <AssistantRow key={assistant.id} assistant={assistant} />
        ))}
      </ul>
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("assistants.title")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2">{content}</CardContent>
    </Card>
  );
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
      .then(() => analytics.assistantDisconnected())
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
            {t("assistants.connectedOn", { date: calendarDays(locale)(assistant.connectedAt) })}
          </span>
        </div>
        <Button
          variant="outline"
          type="button"
          aria-label={t("assistants.disconnectNamed", { name })}
          disabled={disconnection.isPending}
          onClick={() => setConfirming(true)}
        >
          {t("assistants.disconnect")}
        </Button>
      </div>
      {disconnection.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(disconnection.error))}
        </p>
      ) : null}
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
