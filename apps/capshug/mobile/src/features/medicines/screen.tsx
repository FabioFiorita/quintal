import { useIsOffline } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { FlatList, View } from "react-native";
import {
  NotLoaded,
  OfflineNote,
  useLanguage,
  usePageWidth,
  useRoomyScreen,
  useWideScreen,
} from "../../ui/index.ts";
import { TabHeader } from "../account/tab-header.tsx";
import { useMedicineActions } from "./actions.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { useChosenPerson } from "../people/chosen.tsx";
import { listedFor, useNamedMedicines, usePersonShown } from "../people/people.ts";
import { PersonTabs } from "../people/person-choice.tsx";
import { NoMedicines } from "../today/nothing-today.tsx";
import { MedicinePack } from "./medicine-pack.tsx";
import { medicineOptions } from "./options.ts";
import { loadProblem } from "./problems.ts";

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
  const listed = medicines.data && listedFor(medicines.data, person);
  const addMedicine = useTrackingAccess().add(() => router.navigate("/medicines/add"));
  const optionsOf = (medicine: Medicine) =>
    medicineOptions(t, medicine, actions, { offersRefill: true });

  return (
    <>
      <TabHeader actions={[{ icon: "plus", label: t("medicines.add"), onPress: addMedicine }]} />
      {listed === undefined ? (
        <NotLoaded
          loads={[medicines]}
          label={t("medicines.title")}
          notSaved={t("medicines.notSaved")}
          problem={(error) => loadProblem(t, error)}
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
                  options={optionsOf(item)}
                />
              )}
            </View>
          )}
          ListHeaderComponent={
            offline || people.length > 0 ? (
              <View className="mb-3 gap-3">
                <PersonTabs people={people} person={person} onChange={choose} />
                <OfflineNote>{t("medicines.offline")}</OfflineNote>
              </View>
            ) : undefined
          }
          ListEmptyComponent={<NoMedicines person={person} />}
          ItemSeparatorComponent={() => <View className={columns > 1 ? "h-4" : "h-2.5"} />}
          contentContainerClassName={`${width} pt-3 pb-8`}
          contentInsetAdjustmentBehavior="automatic"
          className="flex-1 bg-background"
        />
      )}
    </>
  );
}

function perRow(wide: boolean, roomy: boolean) {
  return roomy ? 3 : wide ? 2 : 1;
}

function endsRow<Item>(items: readonly Item[], columns: number) {
  const missing = (columns - (items.length % columns)) % columns;
  return [...items, ...Array.from({ length: missing }, () => null)];
}
