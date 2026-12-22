import { Sheet, SheetOption, useLanguage } from "../../ui/index.ts";
import type { MedicineOption } from "./menu.ts";

export function ActionsSheet({
  title,
  options,
  onClose,
}: {
  title: string;
  options: readonly MedicineOption[];
  onClose: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Sheet
      menu
      open
      title={title}
      titleVariant="name"
      closeLabel={t("medicines.close")}
      onClose={onClose}
    >
      {options.map(({ label, danger, onPress }) => (
        <SheetOption
          key={label}
          label={label}
          danger={danger}
          onPress={() => {
            onClose();
            onPress();
          }}
        />
      ))}
    </Sheet>
  );
}
