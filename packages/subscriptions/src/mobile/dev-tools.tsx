import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ComponentType } from "react";
import { DevSettings, View } from "react-native";
import { ActionRow, Choice, Row, Rows } from "@quintal/ui/mobile";

export type DevSubscriptionState = "subscribed" | "new-account" | "lapsed";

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
  { value: "new-account", label: "New account" },
  { value: "lapsed", label: "Lapsed" },
] as const;

async function becomes(account: LocalAccount, state: DevSubscriptionState) {
  account.subscribe();
  if (state === "new-account") await account.deleteEverything();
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
        <ActionRow
          label="Reset onboarding"
          onPress={() => resetOnboarding.mutate()}
          disabled={resetOnboarding.isPending}
        />
      </Rows>
    );
  }
  return { Section: DevToolsSection };
}
