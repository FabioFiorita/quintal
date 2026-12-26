import { startingPointMap } from "@quintal/api/client/local";
import { phoneFeatures } from "@quintal/phone/features";
import { translator } from "@tastik/i18n";
import { eventSchemas } from "./src/integrations/analytics/events.ts";
import { startingPoints } from "./src/starting-points.ts";

export const features = () => ({
  startingPoints: startingPointMap(startingPoints),
  ...phoneFeatures({
    eventSchemas,
    translator,
    screens: (t) => ({
      lists: { title: t("lists.title"), empty: t("lists.empty") },
      connectedAssistants: {
        open: t("account.assistants"),
        title: t("assistants.title"),
        empty: t("assistants.empty"),
        disconnect: t("assistants.disconnect"),
      },
      onboarding: {
        promise: t("onboarding.promise.title"),
        continue: t("onboarding.continue"),
      },
      paywall: { title: t("paywall.title"), restore: t("paywall.restore") },
    }),
  }),
});
