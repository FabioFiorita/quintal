import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { EyeIcon, EyeOffIcon } from "@/ui/icons.ts";
import type { useReview } from "./use-review.ts";

export function SupportingFiles({
  review: { supporting, hides, words, searching, toggleSupporting },
}: {
  review: ReturnType<typeof useReview>;
}) {
  const { t } = useLanguage();
  if (supporting === 0 || searching) return null;
  const Icon = hides ? EyeOffIcon : EyeIcon;
  return (
    <div className="flex h-10 shrink-0 items-center gap-2.5 border-b bg-sunk pr-2.5 pl-4 text-sm wide:pr-3.5 wide:pl-5">
      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <p role="status" className="flex-1 font-medium wide:flex-none">
        {words.supporting}
      </p>
      <p className="hidden flex-1 truncate text-muted-foreground wide:block">
        {t("changes.supporting.about")}
      </p>
      <Button compact onClick={toggleSupporting}>
        {words.toggle}
      </Button>
    </div>
  );
}
