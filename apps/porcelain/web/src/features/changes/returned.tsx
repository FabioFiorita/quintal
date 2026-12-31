import { type ChangedFile, nameOf } from "@porcelain/contracts";
import { useCounts } from "@/features/counts.ts";
import { usePlace } from "@/features/topic/place.ts";
import { Notice } from "@/ui/notice.tsx";

const mostNamed = 3;

export function Returned({ files }: { files: readonly ChangedFile[] }) {
  const { returned: words } = useCounts();
  const { show } = usePlace();
  const returned = files.filter((file) => file.returned);
  if (returned.length === 0) return null;
  return (
    <Notice>
      {words(returned.length)}{" "}
      {returned.slice(0, mostNamed).map(({ path }) => (
        <button
          key={path}
          type="button"
          title={path}
          onClick={() => show({ path })}
          className="mr-2 font-medium underline underline-offset-2"
        >
          {nameOf(path)}
        </button>
      ))}
      {returned.length > mostNamed ? "…" : null}
    </Notice>
  );
}
