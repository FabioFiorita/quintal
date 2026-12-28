import type { Files } from "@porcelain/client";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { EllipsisIcon, EyeIcon, EyeOffIcon, PinIcon, PinOffIcon } from "@/ui/icons.ts";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/ui/menu.tsx";

export function FileOptions({ files, path }: { files: Files; path: string }) {
  const { t } = useLanguage();
  const { choiceFor, place } = files;
  const now = choiceFor(path)?.place;
  return (
    <Menu>
      <MenuTrigger
        render={
          <IconButton
            label={t("files.options", { path })}
            className="size-6 opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 data-popup-open:opacity-100 pointer-coarse:opacity-70"
          />
        }
      >
        <EllipsisIcon aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end" className="w-48">
        {now === "pinned" ? (
          <MenuItem onClick={() => place(path, "plain")}>
            <PinOffIcon aria-hidden="true" />
            {t("files.unpin")}
          </MenuItem>
        ) : (
          <MenuItem onClick={() => place(path, "pinned")}>
            <PinIcon aria-hidden="true" />
            {t("files.pin")}
          </MenuItem>
        )}
        {now === "hidden" ? (
          <MenuItem onClick={() => place(path, "plain")}>
            <EyeIcon aria-hidden="true" />
            {t("files.unhide")}
          </MenuItem>
        ) : (
          <MenuItem onClick={() => place(path, "hidden")}>
            <EyeOffIcon aria-hidden="true" />
            {t("files.hide")}
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  );
}
