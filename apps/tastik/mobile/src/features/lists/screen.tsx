import { EmptyState, Screen, useLanguage } from "../../ui/index.ts";

export function ListsScreen() {
  const { t } = useLanguage();
  return (
    <Screen>
      <EmptyState title={t("lists.empty")} />
    </Screen>
  );
}
