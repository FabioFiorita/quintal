import { useIsOffline } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { FlatList, View } from "react-native";
import {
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
import { useChosenPerson } from "../people/chosen.tsx";
import { belongsTo, useNamedMedicines, usePersonShown, useTopOnChange } from "../people/people.ts";
import { PersonTabs } from "../people/person-choice.tsx";
import { NoMedicines } from "../today/nothing-today.tsx";
import { MedicinePack } from "./medicine-pack.tsx";
import { medicineOptions } from "./options.ts";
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
  const medicines = useNamedMedicines();
  const { people } = medicines;
  const person = usePersonShown(people, medicines.data);
  const { choose } = useChosenPerson();
  const offline = useIsOffline();
  const actions = useMedicineActions();
  const columns = perRow(useWideScreen(), useRoomyScreen());
  const width = usePageWidth();
  const list = useRef<FlatList<Medicine | null>>(null);
  useTopOnChange(person, (offset) => list.current?.scrollToOffset({ offset, animated: false }));
  const [actingOn, setActingOn] = useState<string>();
  const listed =
    medicines.data &&
    belongsTo(medicines.data, person).filter(({ status }) => status !== "archived");
  const acting = listed?.find(({ id }) => id === actingOn);
  const addMedicine = useTrackingAccess().add(() => router.navigate("/medicines/add"));
  const optionsOf = (medicine: Medicine) =>
    medicineOptions(t, medicine, actions, { offersRefill: true });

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
          onRetry={medicines.refetch}
        />
      ) : (
        <FlatList
          ref={list}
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
                  options={optionsOf(item)}
                  onOpen={() => router.navigate(`/medicines/${item.id}`)}
                  onActions={() => setActingOn(item.id)}
                />
              )}
            </View>
          )}
          ListHeaderComponent={
            offline || people.length > 0 ? (
              <View className="mb-3 gap-3">
                <PersonTabs people={people} person={person} onChange={choose} />
                {offline ? <OfflineNote>{t("medicines.offline")}</OfflineNote> : null}
              </View>
            ) : undefined
          }
          ListEmptyComponent={<NoMedicines person={person} />}
          ItemSeparatorComponent={() => <View className={columns > 1 ? "h-4" : "h-2.5"} />}
          contentContainerClassName={`${width} pt-3 pb-8`}
          contentInsetAdjustmentBehavior="automatic"
          scrollToOverflowEnabled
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
