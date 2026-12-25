import { Sheet, SheetOption, type MenuOption } from "../../ui/index.ts";

export function ActionsSheet({
  title,
  options,
  onClose,
}: {
  title: string;
  options: readonly MenuOption[];
  onClose: () => void;
}) {
  return (
    <Sheet menu open title={title} titleVariant="name" onClose={onClose}>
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
