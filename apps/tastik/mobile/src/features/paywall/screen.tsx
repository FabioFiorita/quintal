import {
  purchasesUserId,
  useRefreshSubscription,
  useSession,
  useSubscription,
} from "@tastik/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Linking, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.tsx";
import type { Plan } from "../../integrations/purchases/plans.ts";
import {
  Button,
  Card,
  ErrorState,
  FormScreen,
  IconButton,
  Loading,
  Text,
  TextLink,
  useLanguage,
} from "../../ui/index.ts";
import { legalPage } from "./legal.ts";
import { problemMessage } from "../lists/problems.ts";

function planLine(plan: Plan) {
  if (plan.period === "weekly") return "paywall.weekly" as const;
  return plan.freeTrial ? ("paywall.yearlyTrial" as const) : ("paywall.yearly" as const);
}

export function PaywallScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const subscription = useSubscription();
  const header = (
    <Stack.Screen
      options={{
        headerLeft: () => (
          <IconButton
            icon="account"
            label={t("account.title")}
            onPress={() => router.push("/account")}
          />
        ),
      }}
    />
  );
  if (subscription.isPending) return <Loading label={t("app.title")} />;
  if (subscription.isError) {
    return (
      <>
        {header}
        <ErrorState
          title={problemMessage(t, subscription.error)}
          retryLabel={t("app.retry")}
          onRetry={() => void subscription.refetch()}
        />
      </>
    );
  }
  return <Paywall header={header} />;
}

function Paywall({ header }: { header: ReactNode }) {
  const { locale, t } = useLanguage();
  const { analytics, purchases } = useIntegrations();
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
      return purchases.buy(user, plan.id);
    },
    onSuccess: (outcome, plan) => {
      if (outcome !== "bought") return;
      analytics.subscribed(plan.period);
      refresh.mutate();
    },
  });

  const restoring = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Restoring needs a signed-in account.");
      await purchases.restore(user);
    },
    onSettled: () => refresh.mutate(),
  });

  const busy = buying.isPending || restoring.isPending || refresh.isPending;
  const problem = buying.isError
    ? t("paywall.purchaseFailed")
    : restoring.isError
      ? t("paywall.restoreFailed")
      : refresh.isError
        ? problemMessage(t, refresh.error)
        : refresh.data?.active === false
          ? t("paywall.notYet")
          : undefined;

  return (
    <FormScreen>
      {header}
      <Text variant="title">{t("paywall.title")}</Text>
      <Text variant="quiet">{t("price.title")}</Text>
      {plans.isPending ? (
        <Text variant="quiet">{t("paywall.loading")}</Text>
      ) : plans.isError ? (
        <>
          <Text variant="error">{t("paywall.loadFailure")}</Text>
          <Button kind="secondary" label={t("app.retry")} onPress={() => void plans.refetch()} />
        </>
      ) : (
        plans.data.map((plan) => (
          <Card key={plan.id}>
            <Text variant="heading">{t(planLine(plan), { price: plan.price })}</Text>
            <Button
              label={t(
                plan.period === "yearly" ? "paywall.subscribeYearly" : "paywall.subscribeWeekly",
              )}
              kind={plan.period === "yearly" ? "primary" : "secondary"}
              onPress={() => buying.mutate(plan)}
              disabled={busy}
            />
          </Card>
        ))
      )}
      {problem ? <Text variant="error">{problem}</Text> : null}
      <Button
        kind="secondary"
        label={t("paywall.restore")}
        onPress={() => restoring.mutate()}
        disabled={busy}
      />
      <View className="flex-row justify-center">
        <TextLink
          label={t("nav.terms")}
          onPress={() => void Linking.openURL(legalPage(locale, "terms"))}
        />
        <TextLink
          label={t("nav.privacy")}
          onPress={() => void Linking.openURL(legalPage(locale, "privacy"))}
        />
      </View>
    </FormScreen>
  );
}
