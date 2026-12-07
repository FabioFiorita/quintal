import type { Today } from "@capshug/contracts";
import { phoneTimeZoneToFollow, useCapshugClient, useFollowTimeZone } from "@capshug/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useWhenReady } from "../../ui/index.ts";

export function useFollowPhoneTimeZone(day: Today | undefined, readAt: number) {
  const client = useCapshugClient();
  const { reporting } = useIntegrations();
  const follow = useFollowTimeZone();
  useWhenReady(day && `${day.timeZone}@${readAt}`, () => {
    const timeZone = day ? phoneTimeZoneToFollow(client, day) : null;
    if (timeZone === null) return;
    follow
      .mutateAsync({ timeZone })
      .catch((error: unknown) => reporting.report(error, { where: "app", fatal: false }));
  });
}
