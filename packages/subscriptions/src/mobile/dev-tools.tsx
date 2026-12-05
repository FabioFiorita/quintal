import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ComponentType } from "react";
import { DevSettings, View } from "react-native";
import { Button, Choice, Text } from "@quintal/ui/mobile";

export type DevSubscriptionState = "subscribed" | "unsubscribed" | "lapsed";

export interface LocalAccount {
  subscribe(): void;
  lapse(): void;
  deleteEverything(): Promise<void>;
  forgetOnboarding(): Promise<void>;
}

export interface DevTools {
  readonly Section: ComponentType;
}

const states = [
  { value: "subscribed", label: "Subscribed" },
  { value: "unsubscribed", label: "Unsubscribed" },
  { value: "lapsed", label: "Lapsed" },
] as const;

async function becomes(account: LocalAccount, state: DevSubscriptionState) {
  account.subscribe();
  if (state === "unsubscribed") await account.deleteEverything();
  if (state !== "subscribed") account.lapse();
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
    if (!account()) return null;
    return (
      <View className="gap-3 border-t border-border pt-5">
        <Text variant="heading">Developer</Text>
        {state ? (
          <Choice
            label="Subscription"
            options={states}
            value={state}
            onChange={(next) => change.mutate(next)}
          />
        ) : null}
        <Button
          kind="secondary"
          label="Reset onboarding"
          onPress={() => resetOnboarding.mutate()}
          disabled={resetOnboarding.isPending}
        />
      </View>
    );
  }
  return { Section: DevToolsSection };
}
