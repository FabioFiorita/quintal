import { purchasesUserId, useRefreshSubscription, useSession } from "@tastik/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { AppPage } from "../../app-page.tsx";
import { useIntegrations } from "../../integrations/index.tsx";
import type { Plan } from "../../integrations/purchases/plans.ts";
import { useLanguage } from "../../language.tsx";
import { Button } from "../../ui/button.tsx";
import { Notice } from "../../ui/notice.tsx";
import { checkFailure } from "../saving.ts";

const route = getRouteApi("/_signedIn/subscribe");

function planLine(plan: Plan) {
  if (plan.period === "weekly") return "paywall.weekly" as const;
  return plan.freeTrial ? ("paywall.yearlyTrial" as const) : ("paywall.yearly" as const);
}

export function PaywallScreen() {
  const { t } = useLanguage();
  const { purchases } = useIntegrations();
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
    mutationFn: async (planId: string) => {
      if (!user) throw new Error("A purchase needs a signed-in account.");
      return purchases.buy(user, planId);
    },
    onSuccess: (outcome) => {
      if (outcome === "bought") checkAgain();
    },
  });

  function checkAgain() {
    refresh.mutate(undefined, {
      onSuccess: (subscription) => {
        if (subscription.active) void router.navigate({ href: next ?? "/", replace: true });
      },
    });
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
    <AppPage title={t("paywall.title")}>
      <p className="text-text-quiet">{t("price.title")}</p>
      {plans.isPending ? (
        <Notice tone="status">
          <p>{t("paywall.loading")}</p>
        </Notice>
      ) : plans.isError ? (
        <Notice tone="alert">
          <p>{t("paywall.loadFailure")}</p>
          <Button tone="solid" type="button" onClick={() => void plans.refetch()}>
            {t("app.retry")}
          </Button>
        </Notice>
      ) : (
        <ul className="grid gap-2">
          {plans.data.map((plan) => (
            <li
              key={plan.id}
              className="grid justify-items-start gap-3 rounded-card bg-card p-5 ring-1 ring-hairline"
            >
              <p className="text-[20px] font-bold tracking-[-0.01em]">
                {t(planLine(plan), { price: plan.price })}
              </p>
              <Button
                tone="solid"
                type="button"
                disabled={busy}
                onClick={() => buying.mutate(plan.id)}
              >
                {t(
                  plan.period === "yearly" ? "paywall.subscribeYearly" : "paywall.subscribeWeekly",
                )}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {problem ? (
        <p role="alert" className="text-[15px] text-accent">
          {problem}
        </p>
      ) : null}
      <div>
        <Button tone="quiet" type="button" disabled={busy} onClick={checkAgain}>
          {t("paywall.checkAgain")}
        </Button>
      </div>
    </AppPage>
  );
}
