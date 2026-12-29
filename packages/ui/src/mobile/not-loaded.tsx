import { useIsOffline } from "@quintal/api/client";
import { useState, type ReactElement, type ReactNode } from "react";
import { View } from "react-native";
import { EmptyState } from "./empty-state.tsx";
import { ErrorState } from "./error-state.tsx";
import { Loading } from "./loading.tsx";

export interface Load<Data> {
  readonly data: Data | undefined;
  readonly error: unknown;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly refetch: () => unknown;
}

export function NotLoaded({
  loads,
  waiting = false,
  label,
  notSaved,
  problem,
  detail,
  children,
}: {
  loads: readonly Load<unknown>[];
  waiting?: boolean;
  label: string | null;
  notSaved: string | ReactElement;
  problem: (error: unknown) => string;
  detail?: (error: unknown) => string | undefined;
  children?: ReactNode;
}) {
  const pending = loads.some(({ isPending }) => isPending);
  const failed = loads.filter(({ isError }) => isError);
  if (useIsOffline() && pending) {
    if (typeof notSaved !== "string") return notSaved;
    return (
      <View className="flex-1 bg-background px-4 pt-3">
        <EmptyState title={notSaved} />
      </View>
    );
  }
  if (pending || waiting) return label === null ? null : <Loading label={label} />;
  const error = failed[0]?.error;
  return (
    <ErrorState
      title={problem(error)}
      detail={detail?.(error)}
      onRetry={() => {
        for (const { refetch } of failed.length > 0 ? failed : loads) void refetch();
      }}
    >
      {children}
    </ErrorState>
  );
}

export function useFreshAnswer<Data>(
  query: Load<Data> & { isSuccess: boolean; isFetching: boolean },
  wanted = true,
): Load<Data> {
  const [answered, setAnswered] = useState(!wanted);
  if (!answered && query.isSuccess && !query.isFetching) setAnswered(true);
  if (answered) return query;
  return { ...query, data: undefined, isPending: query.isPending || query.isFetching };
}
