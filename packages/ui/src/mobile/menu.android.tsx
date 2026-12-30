import { useState } from "react";
import { MenuSheet } from "./menu-sheet.tsx";
import type { MenuProps } from "./menu.types.ts";

export function Menu({ title, titleVariant, sections, children }: MenuProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {children(() => setOpen(true))}
      <MenuSheet
        title={title}
        titleVariant={titleVariant}
        sections={sections}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
