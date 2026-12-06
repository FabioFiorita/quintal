import { useCatalogMedicines } from "@capshug/client";
import type { CatalogMedicine } from "@capshug/contracts";
import { View } from "react-native";
import { Row, Rows, Text, useLanguage } from "../../ui/index.ts";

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
  const medicines = useCatalogMedicines(chosen === null ? typed : "");
  if (chosen?.activeIngredient) {
    return (
      <Text variant="quiet">
        {t("medicinePage.ingredient", { ingredient: chosen.activeIngredient })}
      </Text>
    );
  }
  if (chosen !== null || medicines.length === 0) return null;
  return (
    <Rows>
      {medicines.map((medicine) => (
        <Row
          key={medicine.catalogCode}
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
  );
}
