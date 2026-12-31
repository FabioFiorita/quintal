import { siteFeatures } from "@quintal/landing/pages";
import { pricing, translator } from "@capshug/i18n";
import { appStoreUrl } from "@capshug/i18n/site";
import { landing } from "./src/features/home/landing.ts";
import { onAppStore } from "./src/site.ts";
import { scheduleChoices } from "./src/features/try-a-schedule/schedule.ts";
import { siteEvents } from "./src/integrations/analytics/events.ts";

export function features() {
  return {
    ...siteFeatures({
      events: siteEvents,
      translator,
      pricing,
      language: (locale) => {
        const t = translator(locale);
        const { download, elsewhere } = landing(locale);
        return {
          chips: Object.fromEntries(
            scheduleChoices.map((choice) => [t(`try.${choice}`), t(`try.${choice}.name`)]),
          ),
          actions: [download, ...elsewhere],
          sections: [t("remind.title"), t("catalog.title"), t("packs.title")],
        };
      },
    }),
    appStore: onAppStore ? appStoreUrl : null,
  };
}
