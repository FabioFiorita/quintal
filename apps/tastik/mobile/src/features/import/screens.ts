import { importScreens } from "@quintal/import/mobile";
import {
  importV4DataMutationOptions,
  tastik,
  useTastikClient,
  v4ImportReceiptQueryOptions,
} from "@tastik/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { findOldTastik } from "./find.ts";

export const {
  ImportScreen,
  ImportSection,
  WelcomeBack,
  useImport: useTastikImport,
} = importScreens({
  product: tastik,
  useIntegrations,
  useOldApp: () => {
    const { t } = useLanguage();
    const client = useTastikClient();
    return {
      find: (data) =>
        findOldTastik(data, {
          now: new Date(),
          untitled: { list: t("import.untitledList"), item: t("import.untitledItem") },
        }),
      receipt: v4ImportReceiptQueryOptions(client),
      send: importV4DataMutationOptions(client),
      counts: ({ lists, items, tags }) => [
        { label: t("import.lists"), value: lists },
        { label: t("import.items"), value: items },
        ...(tags > 0 ? [{ label: t("import.tags"), value: tags }] : []),
      ],
      received: ({ listsCount, itemsCount, tagsCount }) => ({
        lists: listsCount,
        items: itemsCount,
        tags: tagsCount,
        shared: 0,
      }),
      note: ({ shared }) => (shared > 0 ? t("import.sharedNote") : undefined),
    };
  },
});
