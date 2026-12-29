import { translator } from "@porcelain/i18n";
import { pickLocale } from "@quintal/i18n/locales";

type Item = Electron.MenuItemConstructorOptions;

export function menuTemplate({
  platform,
  languages,
  open,
  openThisComputer,
  travel,
}: {
  platform: NodeJS.Platform;
  languages: readonly string[];
  open: (path: string) => void;
  openThisComputer: () => void;
  travel: (way: "back" | "forward") => void;
}): Item[] {
  const t = translator(pickLocale(languages));
  const line: Item = { type: "separator" };
  const settings: Item = {
    label: t("menu.settings"),
    accelerator: "CmdOrCtrl+,",
    click: () => open("/settings"),
  };
  const thisComputer: Item = { label: t("local.status"), click: openThisComputer };
  const quit: Item = { role: "quit", label: t("menu.quit") };
  const close: Item = { role: "close", label: t("menu.close") };
  const isMac = platform === "darwin";
  const ours: Item = {
    label: "Porcelain 2",
    submenu: [
      { role: "about", label: t("menu.about") },
      line,
      settings,
      thisComputer,
      line,
      { role: "hide", label: t("menu.hide") },
      { role: "hideOthers", label: t("menu.hideOthers") },
      { role: "unhide", label: t("menu.showAll") },
      line,
      quit,
    ],
  };
  return [
    ...(isMac ? [ours] : []),
    {
      label: t("menu.file"),
      submenu: isMac ? [close] : [settings, thisComputer, line, close, quit],
    },
    {
      label: t("menu.edit"),
      submenu: [
        { role: "undo", label: t("menu.undo") },
        { role: "redo", label: t("menu.redo") },
        line,
        { role: "cut", label: t("menu.cut") },
        { role: "copy", label: t("menu.copy") },
        { role: "paste", label: t("menu.paste") },
        { role: "selectAll", label: t("menu.selectAll") },
      ],
    },
    {
      label: t("menu.view"),
      submenu: [
        { label: t("menu.back"), accelerator: "CmdOrCtrl+[", click: () => travel("back") },
        { label: t("menu.forward"), accelerator: "CmdOrCtrl+]", click: () => travel("forward") },
        { role: "reload", label: t("menu.reload") },
        line,
        { role: "resetZoom", label: t("menu.zoomReset") },
        { role: "zoomIn", label: t("menu.zoomIn") },
        { role: "zoomOut", label: t("menu.zoomOut") },
        line,
        { role: "togglefullscreen", label: t("menu.fullscreen") },
      ],
    },
    {
      role: "window",
      label: t("menu.window"),
      submenu: [
        { role: "minimize", label: t("menu.minimize") },
        { role: "zoom", label: t("menu.zoom") },
        ...(isMac ? [line, { role: "front", label: t("menu.front") } satisfies Item] : []),
      ],
    },
  ];
}
