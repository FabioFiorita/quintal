import { type HistoryAnswer, type HistoryCitation, lineRange, nameOf } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Chip, View, Words } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";
import { citedText } from "./cited-text.ts";

export function Answer({ answer: { id, answer, citations } }: { answer: HistoryAnswer }) {
  const { t } = useLanguage();
  if (!answer) {
    return (
      <View pad="all" gap="regular">
        <Words size="small" tone="quiet">
          {t(citations.length > 0 ? "answer.onlyCommits" : "answer.nothing")}
        </Words>
        {citations.map((citation) => (
          <View key={citation.mark} gap="tight">
            <Words size="small">
              {citation.kind === "commit" ? citation.subject : citation.note}
            </Words>
            <Cites answerId={id} citations={[citation]} />
          </View>
        ))}
      </View>
    );
  }
  const { how, why, unknown } = answer;
  return (
    <View pad="all" gap="large">
      <Part title={t("history.how")} texts={how} answerId={id} citations={citations} />
      <Part title={t("history.why")} texts={why} answerId={id} citations={citations} />
      {unknown.length > 0 ? (
        <View ground="amber" pad="all">
          <Part
            title={t("answer.unknown")}
            tone="amber"
            texts={unknown}
            answerId={id}
            citations={citations}
          />
        </View>
      ) : null}
    </View>
  );
}

function Part({
  title,
  tone = "quiet",
  texts,
  answerId,
  citations,
}: {
  title: string;
  tone?: "quiet" | "amber";
  texts: readonly string[];
  answerId: string;
  citations: readonly HistoryCitation[];
}) {
  if (texts.length === 0) return null;
  return (
    <View gap="regular">
      <Words size="small" face="strong" tone={tone} heading>
        {title}
      </Words>
      {texts.map((text) => {
        const { words, cited } = citedText(text, citations);
        return (
          <View key={text} gap="small">
            <Words selectable>{words}</Words>
            <Cites answerId={answerId} citations={cited} />
          </View>
        );
      })}
    </View>
  );
}

function Cites({
  answerId,
  citations,
}: {
  answerId: string;
  citations: readonly HistoryCitation[];
}) {
  const { target, prove, beside } = usePlace();
  if (citations.length === 0) return null;
  return (
    <View layout="wrap" gap="small">
      {citations.map((citation) =>
        citation.kind === "commit" ? (
          <Chip
            key={citation.mark}
            mono
            label={citation.sha.slice(0, 7)}
            hint={citation.subject}
            selected={beside && target.commit === citation.sha}
            onPress={() => prove({ answer: answerId, commit: citation.sha })}
          />
        ) : (
          <Chip
            key={citation.mark}
            mono
            label={`${nameOf(citation.path)}:${lineRange(citation)}`}
            hint={citation.path}
            selected={beside && target.path === citation.path && target.from === citation.startLine}
            onPress={() =>
              prove({
                answer: answerId,
                path: citation.path,
                from: citation.startLine,
                to: citation.endLine,
              })
            }
          />
        ),
      )}
    </View>
  );
}
