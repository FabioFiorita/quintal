import { purchasesUserId, useRefreshSubscription, useSession } from "@tastik/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { AppPage } from "../../app-page.tsx";
import { useIntegrations } from "../../integrations/index.tsx";
import type { Plan } from "../../integrations/purchases/plans.ts";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button } from "@quintal/ui/shadcn/button";
import { Skeleton } from "@quintal/ui/shadcn/skeleton";
import { CheckIcon } from "../../ui/icons.ts";
import { checkFailure } from "../saving.ts";

const route = getRouteApi("/_signedIn/subscribe");

const included = [
  "price.feature.kinds",
  "price.feature.devices",
  "price.feature.share",
  "price.feature.assistant",
] as const;

function planLine(plan: Plan) {
  if (plan.period === "weekly") return "paywall.weekly" as const;
  return plan.freeTrial ? ("paywall.yearlyTrial" as const) : ("paywall.yearly" as const);
}

export function PaywallScreen() {
  const { t } = useLanguage();
  const { analytics, purchases } = useIntegrations();
  const { next } = route.useSearch();
  const router = useRouter();
  const session = useSession().data;
  const user = session ? purchasesUserId(session) : undefined;
  const plans = useQuery({
    queryKey: ["purchases", "plans", user],
    queryFn: () => (user ? purchases.plans(user) : Promise.resolve([])),
    enabled: user !== undefined,
  });
  const refresh = useRefreshSubscription();
  const buying = useMutation({
    mutationFn: async (plan: Plan) => {
      if (!user) throw new Error("A purchase needs a signed-in account.");
      analytics.purchaseStarted({ period: plan.period });
      return purchases.buy(user, plan.id);
    },
    onSuccess: (outcome, plan) => {
      if (outcome !== "bought") return;
      analytics.purchaseCompleted({ period: plan.period, free_trial: plan.freeTrial });
      openListsOnceSubscribed();
    },
  });

  function openListsOnceSubscribed(onChecked?: (active: boolean) => void) {
    refresh.mutate(undefined, {
      onSuccess: (subscription) => {
        onChecked?.(subscription.active);
        if (subscription.active) void router.navigate({ href: next ?? "/", replace: true });
      },
    });
  }

  function checkAgain() {
    openListsOnceSubscribed((active) => analytics.subscriptionChecked({ active }));
  }

  const busy = buying.isPending || refresh.isPending;
  const problem = buying.isError
    ? t("paywall.purchaseFailed")
    : refresh.isError
      ? t(checkFailure(refresh.error))
      : refresh.data?.active === false
        ? t("paywall.notYet")
        : undefined;

  return (
    <AppPage title={null} wide stage hideReadOnlyNote>
      <section
        aria-labelledby="paywall-title"
        className="flex w-full max-w-xl flex-col gap-8 justify-self-center sm:rounded-2xl sm:bg-card sm:p-10 sm:text-card-foreground sm:ring-1 sm:ring-foreground/10"
      >
        <header className="grid gap-3">
          <h1
            id="paywall-title"
            className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            {t("paywall.title")}
          </h1>
          <p className="text-muted-foreground sm:text-lg">{t("price.title")}</p>
        </header>
        <ul className="grid gap-2.5">
          {included.map((key) => (
            <li key={key} className="flex items-start gap-3">
              <CheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              {t(key)}
            </li>
          ))}
        </ul>
        {plans.isPending ? (
          <div role="status" className="grid gap-3">
            <span className="sr-only">{t("paywall.loading")}</span>
            <Skeleton className="h-26 rounded-xl sm:h-20" />
            <Skeleton className="h-26 rounded-xl sm:h-20" />
          </div>
        ) : plans.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{t("paywall.loadFailure")}</AlertDescription>
            <AlertAction>
              <Button size="sm" type="button" onClick={() => void plans.refetch()}>
                {t("app.retry")}
              </Button>
            </AlertAction>
          </Alert>
        ) : (
          <ul className="grid gap-3">
            {plans.data.map((plan) => {
              const yearly = plan.period === "yearly";
              return (
                <li
                  key={plan.id}
                  data-recommended={yearly || undefined}
                  className="flex flex-col gap-4 rounded-xl border p-4 transition-colors hover:not-data-recommended:border-foreground/20 data-recommended:border-primary/60 data-recommended:bg-primary/5 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:data-recommended:bg-primary/10"
                >
                  <p id={`plan-${plan.id}`} className="text-base font-medium sm:text-lg">
                    {t(planLine(plan), { price: plan.price })}
                  </p>
                  <Button
                    size="lg"
                    type="button"
                    variant={yearly ? "default" : "outline"}
                    className="w-full sm:w-auto sm:min-w-40"
                    aria-describedby={`plan-${plan.id}`}
                    disabled={busy}
                    onClick={() => buying.mutate(plan)}
                  >
                    {t("paywall.subscribe")}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        {problem ? (
          <p role="alert" className="-mt-4 text-sm text-destructive">
            {problem}
          </p>
        ) : buying.data === "continuesInBrowser" ? (
          <Alert role="status" className="-mt-4">
            <AlertDescription>{t("paywall.continueInBrowser")}</AlertDescription>
          </Alert>
        ) : null}
        <Button
          variant="ghost"
          type="button"
          className="self-center text-muted-foreground"
          disabled={busy}
          onClick={checkAgain}
        >
          {t("paywall.checkAgain")}
        </Button>
      </section>
    </AppPage>
  );
}
