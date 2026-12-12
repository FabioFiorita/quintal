import { Linking } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useWhileMounted } from "../../ui/index.ts";
import { pushPageLink } from "./push-page.ts";

export function useOpenPushes() {
  const { notifications } = useIntegrations();
  useWhileMounted(() =>
    notifications.onOpen((push) => {
      const link = pushPageLink(push);
      if (link !== null) void Linking.openURL(link);
    }),
  );
}
