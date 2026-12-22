import { Linking } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useWhileMounted } from "../../ui/index.ts";
import { useChosenPerson } from "../people/chosen.tsx";
import { pushPageLink } from "./push-page.ts";

export function useOpenPushes() {
  const { notifications } = useIntegrations();
  const { showEveryoneToday } = useChosenPerson();
  useWhileMounted(() =>
    notifications.onOpen((push) => {
      const link = pushPageLink(push);
      if (link === null) return;
      if (push.kind === "doses_due" || push.kind === "doses_follow_up") showEveryoneToday();
      void Linking.openURL(link);
    }),
  );
}
