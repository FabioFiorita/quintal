import { purchasesUserId, useRefreshSubscription, useSession } from "@tastik/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { AppPage } from "../../app-page.tsx";
import { useIntegrations } from "../../integrations/index.tsx";
import type { Plan } from "../../integrations/purchases/plans.ts";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertAction, AlertDescription } from "../../ui/shadcn/alert.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import { Card, CardFooter, CardHeader, CardTitle } from "../../ui/shadcn/card.tsx";
import { checkFailure } from "../saving.ts";

const route = getRouteApi("/_signedIn/subscribe");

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
    <AppPage title={t("paywall.title")} hideReadOnlyNote>
      <p className="text-muted-foreground">{t("price.title")}</p>
      {plans.isPending ? (
        <Alert role="status">
          <AlertDescription>{t("paywall.loading")}</AlertDescription>
        </Alert>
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
          {plans.data.map((plan) => (
            <li key={plan.id}>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">
                    {t(planLine(plan), { price: plan.price })}
                  </CardTitle>
                </CardHeader>
                <CardFooter>
                  <Button
                    size="lg"
                    type="button"
                    variant={plan.period === "yearly" ? "default" : "outline"}
                    disabled={busy}
                    onClick={() => buying.mutate(plan)}
                  >
                    {t(
                      plan.period === "yearly"
                        ? "paywall.subscribeYearly"
                        : "paywall.subscribeWeekly",
                    )}
                  </Button>
                </CardFooter>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : buying.data === "continuesInBrowser" ? (
        <Alert role="status">
          <AlertDescription>{t("paywall.continueInBrowser")}</AlertDescription>
        </Alert>
      ) : null}
      <div>
        <Button variant="ghost" type="button" disabled={busy} onClick={checkAgain}>
          {t("paywall.checkAgain")}
        </Button>
      </div>
    </AppPage>
  );
}
