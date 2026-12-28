import type { Project } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Badge } from "../../ui/index.ts";
import { SyncSheet } from "./sync-sheet.tsx";

export function SyncBadge({ project }: { project: Project }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const local = project.syncMode === "local_only";
  const word = t(local ? "sync.local" : "sync.synced");
  return (
    <>
      <Badge
        glyph={local ? "lock" : "cloud"}
        label={word}
        accessibilityLabel={`${project.name}: ${word}`}
        onPress={() => setOpen(true)}
      />
      <SyncSheet project={project} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
