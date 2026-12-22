import { Sheet, SheetOption, useLanguage, type MenuOption } from "../../ui/index.ts";

export function ActionsSheet({
  title,
  options,
  onClose,
}: {
  title: string;
  options: readonly MenuOption[];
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
