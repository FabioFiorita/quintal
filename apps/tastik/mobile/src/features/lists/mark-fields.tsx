import { listColors, listIcons, type ListColor, type ListIcon } from "@tastik/contracts";
import { ColorPicker, IconPicker, useLanguage } from "../../ui/index.ts";

export function ListMarkFields({
  icon,
  color,
  onIconChange,
  onColorChange,
}: {
  icon: ListIcon;
  color: ListColor;
  onIconChange: (icon: ListIcon) => void;
  onColorChange: (color: ListColor) => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      <IconPicker
        label={t("editList.icon")}
        options={listIcons}
        value={icon}
        color={color}
        optionLabel={(value) => t(`listIcon.${value}`)}
        onChange={onIconChange}
      />
      <ColorPicker
        label={t("editList.color")}
        options={listColors}
        value={color}
        optionLabel={(value) => t(`listColor.${value}`)}
        onChange={onColorChange}
      />
    </>
  );
}
