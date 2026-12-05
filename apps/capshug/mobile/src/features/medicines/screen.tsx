import { useIsOffline, useMedicines } from "@capshug/client";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, View } from "react-native";
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Loading,
  OfflineNote,
  useLanguage,
} from "../../ui/index.ts";
import { ActionsSheet } from "./actions-sheet.tsx";
import { useMedicineActions } from "./actions.ts";
import { useWhenSubscribed } from "../paywall/gate.ts";
import { MedicinePack } from "./medicine-pack.tsx";
import { loadProblem } from "./problems.ts";

export function MedicinesScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const medicines = useMedicines();
  const offline = useIsOffline();
  const actions = useMedicineActions();
  const [actingOn, setActingOn] = useState<string>();
  const listed = medicines.data?.filter(({ status }) => status !== "archived");
  const acting = listed?.find(({ id }) => id === actingOn);
  const addMedicine = useWhenSubscribed()(() => router.push("/medicines/add"));

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View className="flex-row gap-1">
              <IconButton icon="plus" label={t("medicines.add")} onPress={addMedicine} />
              <IconButton
                icon="account"
                label={t("account.title")}
                onPress={() => router.push("/account")}
              />
            </View>
          ),
        }}
      />
      {medicines.isPending && offline ? (
        <View className="flex-1 bg-background px-4 pt-3">
          <EmptyState title={t("medicines.notSaved")} />
        </View>
      ) : medicines.isPending ? (
        <Loading label={t("medicines.title")} />
      ) : listed === undefined ? (
        <ErrorState
          title={loadProblem(t, medicines.error)}
          retryLabel={t("app.retry")}
          onRetry={() => void medicines.refetch()}
        />
      ) : (
        <FlatList
          data={listed}
          keyExtractor={({ id }) => id}
          renderItem={({ item }) => (
            <MedicinePack
              medicine={item}
              actions={actions}
              onOpen={() => router.push(`/medicines/${item.id}`)}
              onActions={() => setActingOn(item.id)}
            />
          )}
          ListHeaderComponent={
            offline ? (
              <View className="mb-3">
                <OfflineNote>{t("medicines.offline")}</OfflineNote>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState title={t("medicines.empty")}>
              <View className="mt-2 self-stretch">
                <Button label={t("medicines.add")} onPress={addMedicine} />
              </View>
            </EmptyState>
          }
          ItemSeparatorComponent={() => <View className="h-2.5" />}
          contentContainerClassName="px-4 pt-3 pb-8"
          contentInsetAdjustmentBehavior="automatic"
          className="flex-1 bg-background"
        />
      )}
      {acting ? (
        <ActionsSheet medicine={acting} actions={actions} onClose={() => setActingOn(undefined)} />
      ) : null}
    </>
  );
}
