import {
  signOutEverywhereMutationOptions,
  signOutMutationOptions,
  useCapshugClient,
  useRegisterDevice,
  useSession,
  type CapshugClient,
} from "@capshug/client";
import { doseVerbs } from "@capshug/contracts";
import { useMutation } from "@tanstack/react-query";
import { Platform } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage, useWhenReady } from "../../ui/index.ts";
import { useNotificationPermission } from "./permission.ts";

const registeredAs = new WeakMap<CapshugClient, string>();

export function useRemindersOnThisDevice() {
  const { locale } = useLanguage();
  const { notifications, reporting } = useIntegrations();
  const client = useCapshugClient();
  const account = useSession().data?.account.id;
  const { status } = useNotificationPermission();
  const registerDevice = useRegisterDevice();
  const ready = account !== undefined && status === "granted" ? `${account}:${locale}` : undefined;

  async function register(accountAndLanguage: string) {
    const pushToken = await notifications.getPushToken();
    if (pushToken === null) return;
    const registration = `${accountAndLanguage}:${pushToken}`;
    if (registeredAs.get(client) === registration) return;
    await registerDevice.mutateAsync({
      id: await notifications.deviceId(),
      pushToken,
      platform: Platform.OS === "android" ? "android" : "ios",
      language: locale,
      criticalAlertsEnabled: false,
      reminderVerbs: [...doseVerbs],
    });
    registeredAs.set(client, registration);
  }

  useWhenReady(ready, (accountAndLanguage) => {
    register(accountAndLanguage).catch((error: unknown) =>
      reporting.report(error, { where: "app", fatal: false }),
    );
  });
}

function useStopRemindersHere() {
  const client = useCapshugClient();
  const { notifications, reporting } = useIntegrations();
  return async (signOut: (client: CapshugClient) => Promise<void>) => {
    registeredAs.delete(client);
    try {
      await client.removeDevice(await notifications.deviceId());
    } catch (error) {
      reporting.report(error, { where: "app", fatal: false });
    }
    await signOut(client);
  };
}

export function useSignOutHere() {
  const stopRemindersHere = useStopRemindersHere();
  return useMutation({
    ...signOutMutationOptions(useCapshugClient()),
    mutationFn: () => stopRemindersHere((client) => client.signOut()),
  });
}

export function useSignOutEverywhereHere() {
  const stopRemindersHere = useStopRemindersHere();
  return useMutation({
    ...signOutEverywhereMutationOptions(useCapshugClient()),
    mutationFn: () => stopRemindersHere((client) => client.signOutEverywhere()),
  });
}
