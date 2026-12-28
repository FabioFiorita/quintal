import type { Asker } from "@porcelain/client";
import { type FileMatch, folderOf, lineRange, nameOf } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Button, Card, Glyph, IconPress, Note, Skeleton, View, Words } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

export function AskRow({ asker }: { asker: Asker }) {
  const { t } = useLanguage();
  const words = t("files.ask", { question: asker.question });
  return (
    <Card label={words} onPress={asker.ask}>
      <View layout="row" gap="regular">
        <Glyph name="ask" size={18} tone="celadon" />
        <View fill>
          <Words size="small" face="strong" lines={2}>
            {words}
          </Words>
        </View>
        <Glyph name="next" tone="quiet" />
      </View>
    </Card>
  );
}

export function Places({ asker }: { asker: Asker }) {
  const { t } = useLanguage();
  const { working, failed, error, found, finder, ask } = asker;
  if (working) {
    return (
      <View>
        <View pad="side">
          <Words size="small" tone="quiet" live>
            {t("files.ask.working")}
          </Words>
        </View>
        <Skeleton label={t("phone.loading")} />
      </View>
    );
  }
  if (failed) {
    return (
      <Note
        action={<Button kind="secondary" size="compact" label={t("app.retry")} onPress={ask} />}
      >
        {error ? <Failure error={error} /> : <Words size="small">{t("files.ask.failed")}</Words>}
      </Note>
    );
  }
  if (!found) return null;
  const { matches } = found;
  return (
    <View>
      <View layout="row" pad="side">
        <View fill>
          <Words face="heading" heading live>
            {t(matches.length > 0 ? "files.found" : "files.ask.none")}
          </Words>
          {matches.length > 0 ? (
            <Words size="tiny" tone="quiet">
              {t("files.found.by", { name: finder })}
            </Words>
          ) : null}
        </View>
        <IconPress glyph="recheck" quiet label={t("files.ask.again")} onPress={ask} />
      </View>
      {matches.map((match) => (
        <Match key={`${match.path}:${match.startLine}`} match={match} />
      ))}
    </View>
  );
}

function Match({ match }: { match: FileMatch }) {
  const { target, prove, beside } = usePlace();
  const { path, startLine, endLine, reason } = match;
  const place = `${nameOf(path)}:${lineRange(match)}`;
  const selected = beside && target.path === path && target.from === startLine;
  return (
    <Card
      look={selected ? "chosen" : "plain"}
      label={`${place}. ${reason}`}
      selected={selected}
      onPress={() => prove({ path, from: startLine, to: endLine })}
    >
      <Words size="small" face="mono" tone="celadon" lines={1} cut="middle">
        {place}
      </Words>
      <Words size="tiny" tone="quiet" lines={1} cut="head">
        {folderOf(path)}
      </Words>
      <Words size="small">{reason}</Words>
    </Card>
  );
}
