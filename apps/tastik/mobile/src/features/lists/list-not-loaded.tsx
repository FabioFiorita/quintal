import { NotLoaded, useLanguage, type Load } from "../../ui/index.ts";
import { problemMessage } from "./problems.ts";

export function ListNotLoaded({
  load,
  title,
  waiting,
}: {
  load: Load<unknown>;
  title: string;
  waiting?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <NotLoaded
      loads={[load]}
      label={title}
      waiting={waiting}
      notSaved={t("offline.notSaved")}
      problem={(error) => problemMessage(t, error)}
    />
  );
}
