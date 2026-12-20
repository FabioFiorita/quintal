import {
  purchasesUserId,
  usePaywallList,
  useRefreshSubscription,
  useSession,
  useV4ActiveLists,
} from "@tastik/client";
import { getRouteApi, useRouteContext, useRouter } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { AppPage } from "../../app-page.tsx";
import { useIntegrations } from "../../integrations/index.tsx";
import type { CheckoutInBrowser, PaywallInPage } from "../../integrations/purchases/paywall.ts";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button, StepRow } from "@quintal/ui/web";
import { useMountedIn } from "../../ui/hooks/mounted-in.ts";
import { CheckIcon, LoaderCircleIcon } from "../../ui/icons.ts";
import { checkFailure } from "../saving.ts";

const route = getRouteApi("/_signedIn/subscribe");

const included = [
  "price.feature.kinds",
  "price.feature.devices",
  "price.feature.share",
  "price.feature.assistant",
] as const;

function useCheckSubscription(onSubscribed: () => void) {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const refresh = useRefreshSubscription();

  function checkSubscription(onChecked?: (active: boolean) => void) {
    refresh.mutate(undefined, {
      onSuccess: (subscription) => {
        onChecked?.(subscription.active);
        if (subscription.active) onSubscribed();
      },
    });
  }

  return {
    checkSubscription,
    checkAgain: () => checkSubscription((active) => analytics.subscriptionChecked({ active })),
    checking: refresh.isPending,
    problem: refresh.isError
      ? t(checkFailure(refresh.error))
      : refresh.data?.active === false
        ? t("paywall.notYet")
        : undefined,
  };
}

function CheckAgain({ checking, onCheck }: { checking: boolean; onCheck: () => void }) {
  const { t } = useLanguage();
  return (
    <Button
      variant="ghost"
      type="button"
      className="self-center text-muted-foreground"
      loading={checking}
      onClick={onCheck}
    >
      {t("paywall.checkAgain")}
    </Button>
  );
}

function Problem({ children }: { children: string }) {
  return (
    <p role="alert" className="text-center text-sm text-destructive">
      {children}
    </p>
  );
}

function PaywallTitle() {
  const { t } = useLanguage();
  const freeLists = useV4ActiveLists().data;
  return t(freeLists ? "v4Free.upgrade" : "paywall.title");
}

function PaywallHere({
  purchases,
  onSubscribed,
  progress,
}: {
  purchases: PaywallInPage;
  onSubscribed: () => void;
  progress?: ReactNode;
}) {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const { starterList } = useRouteContext({ from: "__root__" });
  const session = useSession().data;
  const user = session ? purchasesUserId(session) : undefined;
  const list = usePaywallList(starterList, t("paywall.yourLists"));
  const subscription = useCheckSubscription(onSubscribed);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [purchaseFailed, setPurchaseFailed] = useState(false);
  const problem = purchaseFailed ? t("paywall.purchaseFailed") : subscription.problem;
  const present =
    user === undefined || list === undefined || failed
      ? undefined
      : (target: HTMLElement) => {
          purchases
            .presentPaywall({
              user,
              target,
              list,
              onPurchaseStarted: (plan) => {
                setPurchaseFailed(false);
                analytics.purchaseStarted({ period: plan.period });
              },
              onPurchaseFailed: () => setPurchaseFailed(true),
            })
            .then(
              (plan) => {
                if (plan) {
                  analytics.purchaseCompleted({ period: plan.period, free_trial: plan.freeTrial });
                }
                subscription.checkSubscription();
              },
              () => setFailed(true),
            );
        };
  const { host, drawn } = useMountedIn(present, `${user}\n${list}\n${attempt}`);

  return (
    <section
      aria-labelledby="paywall-title"
      className="flex w-full max-w-xl flex-col gap-6 justify-self-center"
    >
      {progress ? <div className="grid h-10 items-center px-6">{progress}</div> : null}
      <h1 id="paywall-title" className="sr-only">
        <PaywallTitle />
      </h1>
      {failed ? (
        <Alert variant="destructive">
          <AlertDescription>{t("paywall.loadFailure")}</AlertDescription>
          <AlertAction>
            <Button
              size="sm"
              type="button"
              onClick={() => {
                setFailed(false);
                setAttempt((count) => count + 1);
              }}
            >
              {t("app.retry")}
            </Button>
          </AlertAction>
        </Alert>
      ) : (
        <div className="grid">
          <div ref={host} className="col-start-1 row-start-1" />
          {drawn ? null : (
            <div role="status" className="col-start-1 row-start-1 grid min-h-96 place-items-center">
              <LoaderCircleIcon
                aria-hidden="true"
                className="size-6 animate-spin text-muted-foreground"
              />
              <span className="sr-only">{t("paywall.loading")}</span>
            </div>
          )}
        </div>
      )}
      {problem ? <Problem>{problem}</Problem> : null}
      <CheckAgain checking={subscription.checking} onCheck={subscription.checkAgain} />
    </section>
  );
}

function SubscribeInBrowser({
  purchases,
  onSubscribed,
  progress,
}: {
  purchases: CheckoutInBrowser;
  onSubscribed: () => void;
  progress?: ReactNode;
}) {
  const { t } = useLanguage();
  const subscription = useCheckSubscription(onSubscribed);
  const [opened, setOpened] = useState(false);

  return (
    <section
      aria-labelledby="paywall-title"
      className="flex w-full max-w-xl flex-col gap-8 justify-self-center sm:rounded-2xl sm:bg-card sm:p-10 sm:text-card-foreground sm:ring-1 sm:ring-foreground/10"
    >
      {progress ? <StepRow>{progress}</StepRow> : null}
      <header className="grid gap-3">
        <h1
          id="paywall-title"
          className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl"
        >
          <PaywallTitle />
        </h1>
        <p className="text-muted-foreground sm:text-lg">{t("price.title")}</p>
      </header>
      <ul className="grid gap-2.5">
        {included.map((key) => (
          <li key={key} className="flex items-start gap-3">
            <CheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-selected" />
            {t(key)}
          </li>
        ))}
      </ul>
      <Button
        size="lg"
        type="button"
        onClick={() => {
          purchases.openCheckout();
          setOpened(true);
        }}
      >
        {t("paywall.subscribe")}
      </Button>
      {subscription.problem ? (
        <Problem>{subscription.problem}</Problem>
      ) : opened ? (
        <Alert role="status">
          <AlertDescription>{t("paywall.continueInBrowser")}</AlertDescription>
        </Alert>
      ) : null}
      <CheckAgain checking={subscription.checking} onCheck={subscription.checkAgain} />
    </section>
  );
}

export function Paywall({
  onSubscribed,
  progress,
}: {
  onSubscribed: () => void;
  progress?: ReactNode;
}) {
  const { purchases } = useIntegrations();
  return purchases.checkout === "inPage" ? (
    <PaywallHere purchases={purchases} onSubscribed={onSubscribed} progress={progress} />
  ) : (
    <SubscribeInBrowser purchases={purchases} onSubscribed={onSubscribed} progress={progress} />
  );
}

export function PaywallScreen() {
  const { next } = route.useSearch();
  const router = useRouter();
  return (
    <AppPage title={null} wide stage hideReadOnlyNote>
      <Paywall onSubscribed={() => void router.navigate({ href: next ?? "/", replace: true })} />
    </AppPage>
  );
}
