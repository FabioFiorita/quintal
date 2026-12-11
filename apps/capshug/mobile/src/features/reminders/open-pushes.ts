import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useWhileMounted } from "../../ui/index.ts";

export function useOpenPushes() {
  const { notifications } = useIntegrations();
  const router = useRouter();
  useWhileMounted(() =>
    notifications.onOpen((push) => {
      if (push.kind === "rhythm_chapter") router.navigate(`/rhythm/${push.milestone}`);
    }),
  );
}
