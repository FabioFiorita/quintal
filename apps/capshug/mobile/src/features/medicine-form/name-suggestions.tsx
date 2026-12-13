import { catalogRegion } from "./catalog-region.ts";
import { useCatalogMedicines } from "@capshug/client";
import type { CatalogMedicine } from "@capshug/contracts";
import { useState } from "react";
import { View } from "react-native";
import { Row, Rows, Text, useKeepRoomAboveKeyboard, useLanguage } from "../../ui/index.ts";

const namesInSightWhileTyping = 2;
const gapAboveNames = 12;

export function NameSuggestions({
  typed,
  chosen,
  onPick,
}: {
  typed: string;
  chosen: CatalogMedicine | null;
  onPick: (medicine: CatalogMedicine) => void;
}) {
  const { t } = useLanguage();
  const medicines = useCatalogMedicines(chosen === null ? typed : "", catalogRegion());
  const listed = chosen === null ? medicines.length : 0;
  const [listHeight, setListHeight] = useState(0);
  const inSight = Math.min(listed, namesInSightWhileTyping);
  useKeepRoomAboveKeyboard(
    inSight > 0 && listHeight > 0 ? (listHeight * inSight) / listed + gapAboveNames : 0,
  );
  if (chosen?.activeIngredient) {
    return (
      <Text variant="quiet">
        {t("medicinePage.ingredient", { ingredient: chosen.activeIngredient })}
      </Text>
    );
  }
  if (listed === 0) return null;
  return (
    <View onLayout={(event) => setListHeight(event.nativeEvent.layout.height)}>
      <Rows>
        {medicines.map((medicine) => (
          <Row
            key={medicine.name}
            label={medicine.name}
            value={medicine.activeIngredient ?? undefined}
            onPress={() => onPick(medicine)}
          >
            <View className="flex-1 gap-0.5 py-1">
              <Text lines={1}>{medicine.name}</Text>
              {medicine.activeIngredient ? (
                <Text variant="quiet" lines={1}>
                  {medicine.activeIngredient}
                </Text>
              ) : null}
            </View>
          </Row>
        ))}
      </Rows>
    </View>
  );
}
