import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ComponentType } from "react";
import { DevSettings, View } from "react-native";
import { ActionRow, Choice, Row, Rows } from "@quintal/ui/mobile";
import type { LocalPlan } from "../client/local.ts";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";

export type DevSubscriptionState =
  | "free-week"
  | "yearly"
  | "monthly"
  | "no-end-date"
  | "lapsed"
  | "new-account";

export interface LocalAccount {
  subscribe(plan?: LocalPlan): void;
  lapse(): void;
  deleteEverything(): Promise<void>;
  forgetOnboarding(): Promise<void>;
  /** Puts an old one-time purchase in the store, ends the plan and has the phone check again. */
  holdOldPurchase?(): Promise<void>;
}

export interface DevTools {
  readonly Section: ComponentType;
}

const states = [
  { value: "free-week", label: "Free week" },
  { value: "yearly", label: "Yearly" },
  { value: "monthly", label: "Monthly" },
  { value: "no-end-date", label: "No end date" },
  { value: "lapsed", label: "Lapsed" },
  { value: "new-account", label: "New account" },
] as const;

const days = (count: number) => new Date(Date.now() + count * 86_400_000).toISOString();

const plans = {
  "free-week": () => ({ plan: "yearly", trial: true, until: days(7) }),
  yearly: () => ({ plan: "yearly", until: days(365) }),
  monthly: () => ({ plan: "monthly", until: days(30) }),
  "no-end-date": () => ({ plan: null, until: null }),
} satisfies Partial<Record<DevSubscriptionState, () => LocalPlan>>;

export function devSubscriptionState({
  subscription,
  management,
  empty,
}: {
  subscription: Subscription | undefined;
  management: SubscriptionManagement | undefined;
  empty: boolean | undefined;
}): DevSubscriptionState | undefined {
  if (subscription === undefined || empty === undefined) return undefined;
  if (!subscription.active) return empty ? "new-account" : "lapsed";
  if (subscription.expiresAt === null) return "no-end-date";
  if (management === undefined) return undefined;
  if (management.trial) return "free-week";
  return management.plan === "monthly" ? "monthly" : "yearly";
}

async function becomes(account: LocalAccount, state: DevSubscriptionState) {
  if (state !== "lapsed" && state !== "new-account") return account.subscribe(plans[state]());
  account.subscribe();
  if (state === "new-account") await account.deleteEverything();
  account.lapse();
}

export function createDevTools({
  account,
  useSubscriptionState,
}: {
  account: () => LocalAccount | undefined;
  useSubscriptionState: () => DevSubscriptionState | undefined;
}): DevTools {
  function DevToolsSection() {
    const queryClient = useQueryClient();
    const state = useSubscriptionState();
    const change = useMutation({
      networkMode: "always",
      mutationFn: (next: DevSubscriptionState) => {
        const local = account();
        return local ? becomes(local, next) : Promise.resolve();
      },
      onSettled: () => queryClient.invalidateQueries(),
    });
    const resetOnboarding = useMutation({
      networkMode: "always",
      mutationFn: async () => {
        await account()?.forgetOnboarding();
      },
      onSuccess: () => DevSettings.reload(),
    });
    const oldPurchase = useMutation({
      networkMode: "always",
      mutationFn: async () => {
        await account()?.holdOldPurchase?.();
      },
      onSettled: () => queryClient.invalidateQueries(),
    });
    const local = account();
    if (!local) return null;
    return (
      <Rows title="Developer">
        {state ? (
          <Row>
            <View className="flex-1 py-2">
              <Choice
                label="Subscription"
                options={states}
                value={state}
                onChange={(next) => change.mutate(next)}
              />
            </View>
          </Row>
        ) : null}
        {local.holdOldPurchase ? (
          <ActionRow
            label="Old Pro purchase in the store"
            onPress={() => oldPurchase.mutate()}
            loading={oldPurchase.isPending}
          />
        ) : null}
        <ActionRow
          label="Reset onboarding"
          onPress={() => resetOnboarding.mutate()}
          loading={resetOnboarding.isPending}
        />
      </Rows>
    );
  }
  return { Section: DevToolsSection };
}
