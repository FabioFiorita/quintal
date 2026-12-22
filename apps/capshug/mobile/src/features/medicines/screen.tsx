import { useIsOffline, useMedicines } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, Platform, View } from "react-native";
import {
  Button,
  CapsuleHeart,
  EmptyState,
  ErrorState,
  IconButton,
  Loading,
  OfflineNote,
  useLanguage,
  usePageWidth,
  useRoomyScreen,
  useWideScreen,
} from "../../ui/index.ts";
import { TabHeader } from "../account/tab-header.tsx";
import { ActionsSheet } from "./actions-sheet.tsx";
import { useMedicineActions } from "./actions.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { MedicinePack } from "./medicine-pack.tsx";
import { medicineOptions, showSystemMenu } from "./menu.ts";
import { loadProblem } from "./problems.ts";

function perRow(wide: boolean, roomy: boolean) {
  return roomy ? 3 : wide ? 2 : 1;
}

function endsRow<Item>(items: readonly Item[], columns: number) {
  const missing = (columns - (items.length % columns)) % columns;
  return [...items, ...Array.from({ length: missing }, () => null)];
}

export function MedicinesScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const medicines = useMedicines();
  const offline = useIsOffline();
  const actions = useMedicineActions();
  const columns = perRow(useWideScreen(), useRoomyScreen());
  const width = usePageWidth();
  const [actingOn, setActingOn] = useState<string>();
  const listed = medicines.data?.filter(({ status }) => status !== "archived");
  const acting = listed?.find(({ id }) => id === actingOn);
  const addMedicine = useTrackingAccess().add(() => router.navigate("/medicines/add"));
  const optionsOf = (medicine: Medicine) =>
    medicineOptions(t, medicine, actions, { offersRefill: true });
  function openMenu(medicine: Medicine, anchor?: number) {
    if (Platform.OS !== "ios") {
      setActingOn(medicine.id);
      return;
    }
    showSystemMenu({
      title: medicine.name,
      options: optionsOf(medicine),
      cancelLabel: t("medicines.cancel"),
      anchor,
    });
  }

  return (
    <>
      <TabHeader
        actions={<IconButton icon="plus" label={t("medicines.add")} onPress={addMedicine} />}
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
          key={columns}
          numColumns={columns}
          columnWrapperClassName={columns > 1 ? "gap-4" : undefined}
          data={endsRow(listed, columns)}
          keyExtractor={(medicine, index) => medicine?.id ?? `empty ${index}`}
          renderItem={({ item }) => (
            <View className={columns > 1 ? "flex-1" : ""}>
              {item === null ? null : (
                <MedicinePack
                  medicine={item}
                  inGrid={columns > 1}
                  actions={actions}
                  onOpen={() => router.navigate(`/medicines/${item.id}`)}
                  onActions={(anchor) => openMenu(item, anchor)}
                />
              )}
            </View>
          )}
          ListHeaderComponent={
            offline ? (
              <View className="mb-3">
                <OfflineNote>{t("medicines.offline")}</OfflineNote>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              title={t("medicines.empty")}
              hint={t("medicines.emptyHint")}
              picture={<CapsuleHeart width={96} delay={200} />}
            >
              <View className="mt-2 self-stretch">
                <Button label={t("medicines.add")} onPress={addMedicine} />
              </View>
            </EmptyState>
          }
          ItemSeparatorComponent={() => <View className={columns > 1 ? "h-4" : "h-2.5"} />}
          contentContainerClassName={`${width} pt-3 pb-8`}
          contentInsetAdjustmentBehavior="automatic"
          className="flex-1 bg-background"
        />
      )}
      {acting ? (
        <ActionsSheet
          title={acting.name}
          options={optionsOf(acting)}
          onClose={() => setActingOn(undefined)}
        />
      ) : null}
    </>
  );
}
