import { useIsOffline, useMedicines } from "@capshug/client";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, View } from "react-native";
import { EmptyState, ErrorState, IconButton, Loading, Text, useLanguage } from "../../ui/index.ts";
import { ActionsSheet } from "./actions-sheet.tsx";
import { useMedicineActions } from "./actions.ts";
import { MedicinePack } from "./medicine-pack.tsx";
import { problemMessage } from "./problems.ts";

export function MedicinesScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const medicines = useMedicines();
  const offline = useIsOffline();
  const actions = useMedicineActions();
  const [actingOn, setActingOn] = useState<string>();
  const listed = medicines.data?.filter(({ status }) => status !== "archived");
  const acting = listed?.find(({ id }) => id === actingOn);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconButton
              icon="account"
              label={t("account.title")}
              onPress={() => router.push("/account")}
            />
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
          title={problemMessage(t, medicines.error)}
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
              onActions={() => setActingOn(item.id)}
            />
          )}
          ListHeaderComponent={
            offline ? (
              <View
                accessibilityRole="alert"
                className="mb-3 rounded-2xl border border-border bg-card px-4 py-3"
              >
                <Text variant="quiet">{t("medicines.offline")}</Text>
              </View>
            ) : undefined
          }
          ListEmptyComponent={<EmptyState title={t("medicines.empty")} />}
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
