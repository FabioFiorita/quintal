import { describeGroup, type FileGroup, madeWords, useGrouping } from "@porcelain/client";
import type { ChangedFile, Changes, ChangeScope } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import {
  Button,
  Card,
  Glyph,
  Note,
  Quiet,
  ReviewCircle,
  Tray,
  View,
  Words,
} from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { Failure } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { FileRow } from "./file-row.tsx";
import { LineCounts } from "./line-counts.tsx";
import type { Review } from "./use-review.ts";

export function RelatedGroups({
  groups,
  review,
  scope,
}: {
  groups: readonly FileGroup[];
  review: Review;
  scope: ChangeScope;
}) {
  const related = review.query.data?.related;
  if (!related) return <NotGrouped files={review.inReview.length} />;
  return (
    <>
      <Maker related={related} />
      {groups.map((group) => (
        <Group key={group.key} group={group} review={review} scope={scope} />
      ))}
    </>
  );
}

function Failed({ error }: { error: unknown }) {
  const { t } = useLanguage();
  return (
    <Note>
      {error ? <Failure error={error} /> : <Words size="small">{t("changes.group.failed")}</Words>}
    </Note>
  );
}

function NotGrouped({ files }: { files: number }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { topicId } = usePlace();
  const { group, working, failed, error } = useGrouping(topicId);
  return (
    <Quiet
      title={t("changes.group.title", { files: counts.files(files) })}
      body={t(working ? "changes.group.working" : "changes.group.body")}
    >
      {failed ? <Failed error={error} /> : null}
      <Button label={t(failed ? "app.retry" : "changes.group")} loading={working} onPress={group} />
    </Quiet>
  );
}

function Maker({ related }: { related: NonNullable<Changes["related"]> }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { groupAgain, working, failed, error } = useGrouping(topicId);
  const words = madeWords(t, related, working);
  const again = (
    <Button
      kind={related.current ? "secondary" : "primary"}
      size="compact"
      label={t("changes.group.again")}
      loading={working}
      onPress={groupAgain}
    />
  );
  return (
    <>
      {related.current ? (
        <View layout="row" gap="regular">
          <View fill>
            <Words size="small" tone="quiet" live>
              {words}
            </Words>
          </View>
          {again}
        </View>
      ) : (
        <Note action={again}>
          <Words size="small">{words}</Words>
        </Note>
      )}
      {failed ? <Failed error={error} /> : null}
    </>
  );
}

function Group({ group, review, scope }: { group: FileGroup; review: Review; scope: ChangeScope }) {
  const { t, locale } = useLanguage();
  const about = describeGroup({ t, locale }, group);
  const { title, summary, done, fold } = about;
  const rows = (files: readonly ChangedFile[]) =>
    files.map((file) => <FileRow key={file.path} file={file} scope={scope} review={review} />);
  return (
    <Tray done={done}>
      <View gap="small">
        <View layout="top">
          <View fill gap="tight" pad="side">
            <Words face="heading" tone={done ? "quiet" : "text"} heading>
              {title}
            </Words>
            {summary ? (
              <Words size="small" tone="quiet">
                {summary}
              </Words>
            ) : null}
          </View>
          <ReviewCircle
            checked={done}
            label={t("changes.reviewed.group", { title })}
            onPress={() => review.mark(about.toMark, !done)}
          />
        </View>
        <View layout="row" pad="side">
          {about.readFirst ? (
            <View fill>
              <Words size="tiny" face="strong" tone="celadon">
                {t("changes.group.first")}
              </Words>
            </View>
          ) : null}
          <Words size="tiny" tone="quiet">
            {about.state}
          </Words>
        </View>
      </View>
      {rows(group.first)}
      {fold ? (
        <Card
          look="plain"
          row
          label={fold.words}
          open={fold.open}
          onPress={() => review.fold(group.foldKey)}
        >
          <Glyph name={fold.open ? "down" : "next"} tone="quiet" />
          <View fill>
            <Words size="small" tone="quiet">
              {fold.words}
            </Words>
          </View>
          <LineCounts {...fold} />
        </Card>
      ) : null}
      {rows(group.unfolded)}
      {group.supporting.length > 0 ? (
        <View pad="side">
          <Words size="tiny" face="strong" tone="quiet">
            {t("changes.supporting")}
          </Words>
        </View>
      ) : null}
      {rows(group.supporting)}
    </Tray>
  );
}
