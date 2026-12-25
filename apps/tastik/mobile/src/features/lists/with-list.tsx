import { useList } from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import type { ReactNode } from "react";
import { Loaded, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "./problems.ts";

export function WithList({
  listId,
  title,
  waiting,
  children,
}: {
  listId: string;
  title: string;
  waiting?: boolean;
  children: (list: ListDetail) => ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <Loaded
      load={useList(listId)}
      label={title}
      waiting={waiting}
      notSaved={t("offline.notSaved")}
      problem={(error) => problemMessage(t, error)}
    >
      {children}
    </Loaded>
  );
}
