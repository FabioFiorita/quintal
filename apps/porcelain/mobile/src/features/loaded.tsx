import { failureWords, refusedWith } from "@porcelain/client";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useLanguage } from "../language.ts";
import { ErrorState, Loading, Text } from "../ui/index.ts";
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
  if (!query.isError) return <Loading label={t("phone.loading")} />;
  if (refusedWith(query.error, "not_connected")) return <ConnectAgain />;
  const { word, detail } = failureWords(query.error);
  return <ErrorState title={t(word)} detail={detail} onRetry={() => void query.refetch()} />;
}

export function Failure({ error }: { error: unknown }) {
  const { t } = useLanguage();
  const { word, detail } = failureWords(error);
  return (
    <View className="gap-1">
      <Text variant="error">{t(word)}</Text>
      {detail ? (
        <Text variant="code" selectable>
          {detail}
        </Text>
      ) : null}
    </View>
  );
}
