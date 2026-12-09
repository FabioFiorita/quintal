import {
  TastikApiError,
  TastikOfflineError,
  useApproveOAuthConsent,
  useDenyOAuthConsent,
  useIsOffline,
  useOAuthConsent,
  useSubscription,
} from "@tastik/client";
import {
  oauthAuthorizeRequestSchema,
  type AssistantScope,
  type OAuthAuthorizeRequest,
  type OAuthConsent,
} from "@tastik/contracts";
import { Link, useLocation, useRouteContext } from "@tanstack/react-router";
import { useState } from "react";
import { AppPage } from "../../app-page.tsx";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button } from "@quintal/ui/web";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { Empty, EmptyContent, EmptyDescription } from "@quintal/ui/shadcn/empty";

const invalidRequestCodes = new Set(["oauth_request_invalid", "invalid_input"]);

function isInvalidRequest(error: unknown) {
  return error instanceof TastikApiError && invalidRequestCodes.has(error.body.error);
}

function requestFrom(search: string) {
  return oauthAuthorizeRequestSchema.safeParse(Object.fromEntries(new URLSearchParams(search)));
}

export function ConnectScreen() {
  const { t } = useLanguage();
  const search = useLocation({ select: (location) => location.searchStr });
  const request = requestFrom(search);
  return (
    <AppPage title={t("connect.title")} hideReadOnlyNote>
      {request.success ? <Consent request={request.data} /> : <InvalidRequest />}
    </AppPage>
  );
}

function InvalidRequest() {
  const { t } = useLanguage();
  return (
    <Empty role="status" className="border">
      <EmptyDescription>{t("connect.invalid")}</EmptyDescription>
      <EmptyContent>
        <Link to="/" className={buttonVariants({ size: "lg" })}>
          {t("app.backToLists")}
        </Link>
      </EmptyContent>
    </Empty>
  );
}

function Consent({ request }: { request: OAuthAuthorizeRequest }) {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const consent = useOAuthConsent(request);
  if (consent.isPending) {
    return (
      <Alert role="status">
        <AlertDescription>{t(offline ? "offline.notSaved" : "connect.loading")}</AlertDescription>
      </Alert>
    );
  }
  if (consent.data === undefined) {
    if (isInvalidRequest(consent.error)) return <InvalidRequest />;
    return (
      <Alert variant="destructive">
        <AlertDescription>{t("connect.loadFailure")}</AlertDescription>
        <AlertAction>
          <Button size="sm" type="button" onClick={() => void consent.refetch()}>
            {t("app.retry")}
          </Button>
        </AlertAction>
      </Alert>
    );
  }
  return <ConsentForm request={request} consent={consent.data} />;
}

function ConsentForm({
  request,
  consent,
}: {
  request: OAuthAuthorizeRequest;
  consent: OAuthConsent;
}) {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const leave = useRouteContext({ from: "/_signedIn/connect", select: (context) => context.leave });
  const subscribed = useSubscription().data?.active !== false;
  const approval = useApproveOAuthConsent();
  const denial = useDenyOAuthConsent();
  const [scope, setScope] = useState<AssistantScope>(consent.requestedScope);
  const failure = approval.error ?? denial.error;
  const allowing = approval.isPending || approval.isSuccess;
  const cancelling = denial.isPending || denial.isSuccess;

  if (isInvalidRequest(failure)) return <InvalidRequest />;

  function allow() {
    denial.reset();
    approval.mutate(
      { request, scope },
      {
        onSuccess: ({ redirectTo }) => {
          analytics.assistantConnected({ scope });
          leave(redirectTo);
        },
      },
    );
  }

  function cancel() {
    approval.reset();
    denial.mutate(request, { onSuccess: ({ redirectTo }) => leave(redirectTo) });
  }

  return (
    <Card>
      <CardContent className="grid gap-5">
        <div className="grid gap-1">
          <p className="font-medium break-words">
            {t("connect.lead", { name: consent.clientName ?? t("connect.unnamed") })}
          </p>
          <p className="text-sm break-words text-muted-foreground">
            {t("connect.returnsTo", { host: consent.redirectHost })}
          </p>
        </div>
        <RadioChoice
          label={t("connect.access")}
          value={scope}
          options={[
            {
              value: "read",
              label: t("assistants.scope.read"),
              description: t("connect.readDetail"),
            },
            {
              value: "read write",
              label: t("assistants.scope.read write"),
              description: t("connect.readWriteDetail"),
            },
          ]}
          onValueChange={setScope}
        />
        {subscribed ? null : (
          <p className="text-sm text-muted-foreground">{t("connect.readOnlyNow")}</p>
        )}
        {failure ? (
          <p role="alert" className="text-sm text-destructive">
            {t(
              failure instanceof TastikOfflineError ? "offline.needsConnection" : "signIn.failure",
            )}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={cancelling} loading={allowing} onClick={allow}>
            {t("connect.allow")}
          </Button>
          <Button
            variant="ghost"
            type="button"
            disabled={allowing}
            loading={cancelling}
            onClick={cancel}
          >
            {t("list.cancel")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
