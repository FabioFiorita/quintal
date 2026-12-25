import type { AttachmentBadge as Badge } from "@tastik/client";
import { ImageIcon, PaperclipIcon } from "../../ui/icons.ts";

export function AttachmentBadge({ badge }: { badge: Badge | undefined }) {
  if (badge === undefined) return null;
  return (
    <span
      role="img"
      aria-label={badge.label}
      title={badge.label}
      className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums"
    >
      {badge.image ? <ImageIcon className="size-3.5" aria-hidden="true" /> : null}
      <PaperclipIcon className="size-3.5" aria-hidden="true" />
      {badge.count}
    </span>
  );
}
