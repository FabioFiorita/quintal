import { memoryStorage } from "@quintal/api/client/local";
import { setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { keptUntilSignOut } from "@quintal/onboarding/client";
import { defineOnboarding } from "@quintal/onboarding/contracts";
import { useState } from "react";
import { Text } from "react-native";
import { beforeEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import { EntryGate } from "./entry-gate.tsx";
import { IntegrationsProvider } from "./integrations.tsx";

const flow = defineOnboarding({
  id: "example",
  steps: [
    { kind: "promise", id: "promise" },
    { kind: "question", id: "goal", choice: "one", options: ["one", "two"] },
    { kind: "account", id: "save" },
    { kind: "paywall", id: "paywall" },
  ],
});
const account = { id: "account", emailVerified: true };
const nothingOld = {
  checking: false,
  offer: { screen: null, opens: null, row: null },
  oldDataOnPhone: false,
  seen: false,
};
const oldPhone = {
  ...nothingOld,
  offer: { screen: "offer", opens: "offer", row: "offer" },
} as const;

let mounts = 0;

function Shown({ firstScreen }: { firstScreen: string }) {
  const [mount] = useState(() => (mounts += 1));
  return <Text>{`Showing ${firstScreen}, mount ${mount}`}</Text>;
}

const { render } = useScreenRoot();
const integrations = keptUntilSignOut(memoryStorage(), ({ journey }) => ({
  onboarding: journey(flow),
}));

function show(facts: Partial<Parameters<typeof EntryGate>[0]>) {
  render(
    <IntegrationsProvider integrations={integrations}>
      <EntryGate account={account} flow={flow} oldData={nothingOld} newcomer={false} {...facts}>
        {({ firstScreen }) => <Shown firstScreen={firstScreen} />}
      </EntryGate>
    </IntegrationsProvider>,
  );
}

beforeEach(() => {
  mounts = 0;
});

test("#400: keeps the screen mounted while an account is checked, then opens what the check decides", async () => {
  show({ account: undefined });
  await expect.element(page.getByText("Showing /welcome, mount 1")).toBeVisible();
  show({ newcomer: undefined });
  await expect.element(page.getByText("Showing /welcome, mount 1")).toBeVisible();
  show({ newcomer: true });
  await expect.element(page.getByText("Showing /subscribe, mount 1")).toBeVisible();
});

test("signing out opens the welcome even while the account was still being checked", async () => {
  show({});
  await expect.element(page.getByText("Showing /, mount 1")).toBeVisible();
  show({ account: undefined, newcomer: undefined });
  await expect.element(page.getByText("Showing /welcome, mount 1")).toBeVisible();
});

test("the screens under an import opened from Settings stay as they were until the person leaves it", async () => {
  show({ newcomer: true });
  await expect.element(page.getByText("Showing /subscribe, mount 1")).toBeVisible();
  setRouterHistory({ pathname: "/import" });
  show({ newcomer: false });
  await expect.element(page.getByText("Showing /subscribe, mount 1")).toBeVisible();
  setRouterHistory({ pathname: "/account" });
  await expect.element(page.getByText("Showing /, mount 1")).toBeVisible();
});

test("the import that opens first hands over to what comes next", async () => {
  setRouterHistory({ pathname: "/import" });
  show({ oldData: oldPhone, newcomer: true });
  await expect.element(page.getByText("Showing /import, mount 1")).toBeVisible();
  show({ newcomer: true });
  await expect.element(page.getByText("Showing /subscribe, mount 1")).toBeVisible();
});
