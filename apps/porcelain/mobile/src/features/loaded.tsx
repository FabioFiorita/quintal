import { failureWords, refusedWith } from "@porcelain/client";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useLanguage } from "../language.ts";
import { Button, Note, Skeleton, View, Words } from "../ui/index.ts";
import { ConnectAgain } from "./settings/disconnect.tsx";

export function Loaded<Data>({
  query,
  children,
}: {
  query: UseQueryResult<Data>;
  children: (data: Data) => ReactNode;
}) {
  const { t } = useLanguage();
  if (query.data !== undefined) return children(query.data);
  if (!query.isError) return <Skeleton label={t("phone.loading")} />;
  if (refusedWith(query.error, "not_connected")) return <ConnectAgain />;
  return (
    <View pad="all">
      <Note
        action={
          <Button
            kind="secondary"
            size="compact"
            label={t("app.retry")}
            loading={query.isFetching}
            onPress={() => void query.refetch()}
          />
        }
      >
        <Failure error={query.error} />
      </Note>
    </View>
  );
}

export function Failure({ error }: { error: unknown }) {
  const { t } = useLanguage();
  const { word, detail } = failureWords(error);
  return (
    <>
      <Words size="small">{t(word)}</Words>
      {detail ? (
        <Words size="tiny" face="mono" tone="quiet" selectable>
          {detail}
        </Words>
      ) : null}
    </>
  );
}
