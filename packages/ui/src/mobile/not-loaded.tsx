import { useIsOffline } from "@quintal/api/client";
import { useState, type ReactElement } from "react";
import { View } from "react-native";
import { EmptyState } from "./empty-state.tsx";
import { ErrorState } from "./error-state.tsx";
import { Loading } from "./loading.tsx";

interface Load<Data> {
  readonly data: Data | undefined;
  readonly error: unknown;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly refetch: () => unknown;
}

export function NotLoaded({
  load,
  waiting = false,
  label,
  notSaved,
  problem,
}: {
  load: Load<unknown>;
  waiting?: boolean;
  label: string | null;
  notSaved: string | ReactElement;
  problem: (error: unknown) => string;
}) {
  const offline = useIsOffline();
  if (load.isPending && offline) {
    if (typeof notSaved !== "string") return notSaved;
    return (
      <View className="flex-1 bg-background px-4 pt-3">
        <EmptyState title={notSaved} />
      </View>
    );
  }
  if (load.isPending || waiting) return label === null ? null : <Loading label={label} />;
  return <ErrorState title={problem(load.error)} onRetry={() => void load.refetch()} />;
}

export function bothLoads(first: Load<unknown>, second: Load<unknown>): Load<unknown> {
  return {
    data: undefined,
    error: first.error ?? second.error,
    isPending: first.isPending || second.isPending,
    isError: first.isError || second.isError,
    refetch: () => {
      if (first.isError) void first.refetch();
      if (second.isError) void second.refetch();
    },
  };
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
