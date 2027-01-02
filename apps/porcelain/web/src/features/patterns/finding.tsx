import type { FindingShown } from "@porcelain/client";
import { Spinner } from "@quintal/ui/shadcn/spinner";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Notice } from "@/ui/notice.tsx";

const Working = ({ words }: { words: string }) => (
  <p role="status" className="flex items-center gap-2 text-muted-foreground">
    <Spinner role="presentation" aria-label={undefined} />
    <span className="flex-1 text-pretty">{words}</span>
  </p>
);

export function Finding({ state: { working, error, problem }, words, onRetry }: FindingShown) {
  const { t } = useLanguage();
  if (working) return <Working words={words} />;
  if (!error && problem === undefined) return null;
  return (
    <Notice
      action={
        <Button compact variant="default" onClick={onRetry}>
          {t("app.retry")}
        </Button>
      }
    >
      {error ? <Failure error={error} /> : problem}
    </Notice>
  );
}
