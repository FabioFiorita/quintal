import { useIsOffline, useRestoreMedicine } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { Alert, FlatList, View } from "react-native";
import {
  Button,
  EmptyState,
  ErrorState,
  Loading,
  OfflineNote,
  readableWidth,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { loadProblem, problemMessage } from "../medicines/problems.ts";
import { useNamedMedicines, type ShownPerson } from "../people/people.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { requiresSubscription } from "@quintal/subscriptions/client";

export function ArchivedMedicinesScreen() {
  const { t } = useLanguage();
  const medicines = useNamedMedicines();
  const offline = useIsOffline();
  const restore = useRestoreMedicine();
  const access = useTrackingAccess();
  const archived = medicines.data?.filter(({ status }) => status === "archived");
  const failed = (error: unknown) => {
    if (requiresSubscription(error)) return;
    Alert.alert(problemMessage(t, error), undefined, [{ text: t("medicines.close") }]);
  };

  if (medicines.isPending && offline) {
    return (
      <View className="flex-1 bg-background px-4 pt-3">
        <EmptyState title={t("medicines.notSaved")} />
      </View>
    );
  }
  if (medicines.isPending) return <Loading label={t("archived.title")} />;
  if (archived === undefined) {
    return (
      <ErrorState
        title={loadProblem(t, medicines.error)}
        retryLabel={t("app.retry")}
        onRetry={medicines.refetch}
      />
    );
  }
  return (
    <FlatList
      data={archived}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => (
        <ArchivedMedicine
          medicine={item}
          other={medicines.people.find(({ id, isSelf }) => id === item.personId && !isSelf)}
          restoring={restore.isPending && restore.variables === item.id}
          onRestore={access.add(() => restore.mutate(item.id, { onError: failed }))}
        />
      )}
      ListHeaderComponent={
        offline ? (
          <View className="mb-3">
            <OfflineNote>{t("archived.offline")}</OfflineNote>
          </View>
        ) : undefined
      }
      ListEmptyComponent={<EmptyState title={t("archived.empty")} />}
      ItemSeparatorComponent={() => <View className="h-2.5" />}
      contentContainerClassName={`${readableWidth} px-4 pt-3 pb-8`}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-background"
    />
  );
}

function ArchivedMedicine({
  medicine,
  other,
  restoring,
  onRestore,
}: {
  medicine: Medicine;
  other: ShownPerson | undefined;
  restoring: boolean;
  onRestore: () => void;
}) {
  const { t } = useLanguage();
  return (
    <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5">
      <View className="flex-1 gap-0.5">
        <Text variant="name">{medicine.name}</Text>
        {medicine.strength ? <Text variant="quiet">{medicine.strength}</Text> : null}
        {other ? <Text variant="quiet">{t("people.for", { name: other.label })}</Text> : null}
      </View>
      <Button
        kind="secondary"
        label={t("archived.restore")}
        accessibilityLabel={t("archived.restoreName", { name: medicine.name })}
        onPress={onRestore}
        loading={restoring}
      />
    </View>
  );
}
