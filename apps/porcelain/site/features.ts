import { siteFeatures } from "@quintal/landing/pages";
import { translator } from "@porcelain/i18n";
import { released } from "@porcelain/i18n/site";
import { landing } from "./src/features/home/landing.ts";
import { agentChoices } from "./src/features/try-a-review/agents.ts";
import { siteEvents } from "./src/integrations/analytics/events.ts";

export function features() {
  return {
    ...siteFeatures({
      events: siteEvents,
      translator,
      language: (locale) => {
        const t = translator(locale);
        const { download, elsewhere } = landing(locale);
        return {
          chips: Object.fromEntries(agentChoices(t).map(({ label, value }) => [label, value])),
          actions: [download, ...elsewhere],
          sections: [t("steps.title"), t("onboarding.howItGoes.title"), t("yourCode.title")],
        };
      },
    }),
    released,
  };
}
