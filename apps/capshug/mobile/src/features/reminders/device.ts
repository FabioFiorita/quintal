import {
  signOutMutationOptions,
  sessionQueryOptions,
  useCapshugClient,
  registerDeviceMutationOptions,
  useRegisterDevice,
  useSession,
  type CapshugClient,
} from "@capshug/client";
import { doseVerbs } from "@capshug/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Platform } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage, useWhenReady } from "../../ui/index.ts";
import { useOldReminders } from "./old-reminders.ts";
import { useCriticalAlerts, useNotificationPermission } from "./permission.ts";

const signingOut = ["capshug", "sign-out-here"] as const;
const registeredAs = new WeakMap<CapshugClient, string>();

export function useRegistration() {
  const queryClient = useQueryClient();
  const { locale } = useLanguage();
  const { notifications } = useIntegrations();
  const client = useCapshugClient();
  const account = useSession().data?.account.id;
  const { status } = useNotificationPermission();
  const critical = useCriticalAlerts().status;
  const registerDevice = useRegisterDevice();
  const ready =
    account !== undefined && status === "granted" && critical !== undefined
      ? `${account}:${locale}:${critical}`
      : undefined;

  function current() {
    return (
      account !== undefined &&
      queryClient.isMutating({ mutationKey: signingOut }) === 0 &&
      queryClient.getQueryData(sessionQueryOptions(client).queryKey)?.account.id === account
    );
  }

  async function register() {
    if (!ready || !current()) return false;
    const pushToken = await notifications.getPushToken();
    if (pushToken === null || !current()) return false;
    const registration = `${ready}:${pushToken}`;
    if (registeredAs.get(client) === registration) return true;
    const id = await notifications.deviceId();
    if ((await notifications.permission()) !== "granted" || !current()) return false;
    await registerDevice.mutateAsync({
      id,
      pushToken,
      platform: Platform.OS === "android" ? "android" : "ios",
      language: locale,
      criticalAlertsEnabled: critical === "on",
      reminderVerbs: [...doseVerbs],
    });
    if (!current()) return false;
    registeredAs.set(client, registration);
    return true;
  }

  return { ready, register, current };
}

export function useRemindersOnThisDevice() {
  const { reporting } = useIntegrations();
  const { ready, register } = useRegistration();
  const old = useOldReminders();
  useWhenReady(old.data === false ? ready : undefined, () => {
    register().catch((error: unknown) => reporting.report(error, { where: "app", fatal: false }));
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
  const client = useCapshugClient();
  const stopRemindersHere = useStopRemindersHere();
  return useMutation({
    ...signOutMutationOptions(client),
    mutationKey: signingOut,
    scope: registerDeviceMutationOptions(client).scope,
    mutationFn: () => stopRemindersHere((client) => client.signOut()),
  });
}
