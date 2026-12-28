import type { HistoryAnswer, HistoryCitation } from "@porcelain/contracts";
import { lineRange, nameOf } from "@/features/claims/status-words.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";

export function Answer({ answer: { answer, citations } }: { answer: HistoryAnswer }) {
  const { t } = useLanguage();
  if (!answer) {
    return (
      <div className="px-4 pt-1 pb-4 wide:px-9">
        <p className="text-base text-muted-foreground">
          {t(citations.length > 0 ? "answer.onlyCommits" : "answer.nothing")}
        </p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {citations.map((citation) => (
            <li key={citation.mark} className="flex items-baseline gap-2">
              <Cite citation={citation} />
              <span>{citation.kind === "commit" ? citation.subject : citation.note}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const { how, why, unknown } = answer;
  return (
    <div className="flex flex-col gap-4 px-4 pt-1 pb-5 wide:px-9">
      <Part title={t("history.how")} paragraphs={how} citations={citations} />
      <Part title={t("history.why")} paragraphs={why} citations={citations} />
      {unknown.length > 0 ? (
        <section className="rounded-lg bg-amber-soft px-4 py-3">
          <h3 className="font-sans text-sm font-semibold text-amber-ink">{t("answer.unknown")}</h3>
          {unknown.map((text) => (
            <p key={text} className="mt-1 text-base">
              <Cited text={text} citations={citations} />
            </p>
          ))}
        </section>
      ) : null}
    </div>
  );
}

function Part({
  title,
  paragraphs,
  citations,
}: {
  title: string;
  paragraphs: readonly string[];
  citations: readonly HistoryCitation[];
}) {
  if (paragraphs.length === 0) return null;
  return (
    <section>
      <h3 className="font-sans text-sm font-semibold text-muted-foreground">{title}</h3>
      {paragraphs.map((text) => (
        <p key={text} className="mt-1 text-base">
          <Cited text={text} citations={citations} />
        </p>
      ))}
    </section>
  );
}

const marks = /\s*\[\[([^\]]+)\]\]/;

function Cited({ text, citations }: { text: string; citations: readonly HistoryCitation[] }) {
  return text.split(marks).map((part, index) => {
    if (index % 2 === 0) return part;
    const citation = citations.find(({ mark }) => mark === part);
    return citation ? <Cite key={index} citation={citation} /> : null;
  });
}

function Cite({ citation }: { citation: HistoryCitation }) {
  const { place, show } = usePlace();
  const { answer } = place;
  const shown =
    citation.kind === "commit"
      ? place.commit === citation.sha
      : place.path === citation.path && place.from === citation.startLine;
  const target =
    citation.kind === "commit"
      ? { answer, commit: citation.sha }
      : { answer, path: citation.path, from: citation.startLine, to: citation.endLine };
  return (
    <button
      type="button"
      aria-pressed={shown}
      title={citation.kind === "commit" ? citation.subject : citation.path}
      onClick={() => show(target)}
      className={`mx-1 rounded-sm px-1.5 py-px font-mono text-xs whitespace-nowrap transition-colors ${
        shown ? "bg-foreground text-paper" : "bg-pick hover:bg-edge/70"
      }`}
    >
      {citation.kind === "commit"
        ? citation.sha.slice(0, 7)
        : `${nameOf(citation.path)}:${lineRange(citation)}`}
    </button>
  );
}
