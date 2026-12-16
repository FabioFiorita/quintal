import { useSession } from "@capshug/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntegrations } from "../../integrations/provider.ts";

export const oldRemindersKey = ["capshug-phone", "old-reminders"] as const;

export function useOldReminders() {
  const { notifications } = useIntegrations();
  return useQuery({
    queryKey: oldRemindersKey,
    queryFn: () => notifications.hasOldAppReminders(),
    networkMode: "always",
    staleTime: Infinity,
  });
}

const importedHereKey = (account: string | undefined) =>
  ["capshug-phone", "imported-here", account] as const;

export function useImportedHere() {
  const account = useSession().data?.account.id;
  const { importDevice } = useIntegrations();
  return useQuery({
    queryKey: importedHereKey(account),
    queryFn: () => (account ? importDevice.afterImportRan(account) : false),
    enabled: account !== undefined,
    staleTime: Infinity,
    networkMode: "always",
  });
}

export function useRememberImportHere() {
  const account = useSession().data?.account.id;
  const { importDevice, reporting } = useIntegrations();
  const queries = useQueryClient();
  return async () => {
    if (!account) return;
    try {
      await importDevice.markAfterImportRan(account);
      await queries.invalidateQueries({ queryKey: importedHereKey(account) });
    } catch (error) {
      reporting.report(error, { where: "app", fatal: false });
    }
  };
}
