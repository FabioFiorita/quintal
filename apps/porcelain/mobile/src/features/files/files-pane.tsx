import { isQuestion, useAsker, useFiles, useOrganizer } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { matcher } from "@porcelain/contracts/rules";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Card, Glyph, IconPress, Note, Scroll, SearchField, View, Words } from "../../ui/index.ts";
import { Failure, Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { AskRow, Places } from "./found.tsx";
import { Listing } from "./listing.tsx";
import { FileEntry, GroupHeading } from "./rows.tsx";
import { Suggestion } from "./suggestion.tsx";

const mostFound = 200;

export function FilesPane({ detail: { topic } }: { detail: TopicDetail }) {
  const { t, locale } = useLanguage();
  const { prove } = usePlace();
  const [search, setSearch] = useState("");
  const files = useFiles(topic);
  const organizer = useOrganizer(topic.projectId, locale);
  const asker = useAsker(topic.id, search);
  const { tree, changed, problem } = files;
  const searching = asker.question !== "";
  const named = searching ? (tree.data ?? []).filter(matcher(search)).slice(0, mostFound) : [];
  const submit = () => {
    const [first] = named;
    if (first && !isQuestion(search)) prove({ path: first });
    else if (asker.canAsk) asker.ask();
  };
  return (
    <Scroll paper refresh={tree.refetch}>
      <View layout="row" gap="tight">
        <SearchField
          label={t("files.searchOrAsk")}
          clear={t("files.clear")}
          value={search}
          onChange={setSearch}
          onSubmit={submit}
        />
        <IconPress
          glyph="organize"
          label={t("files.organize")}
          disabled={organizer.working}
          onPress={() => {
            setSearch("");
            organizer.organize();
          }}
        />
      </View>
      {problem ? (
        <Note>
          <Failure error={problem} />
        </Note>
      ) : null}
      <Loaded query={tree}>
        {() =>
          searching ? (
            <>
              {asker.canAsk ? <AskRow asker={asker} /> : <Places asker={asker} />}
              {named.length > 0 ? (
                <View>
                  <GroupHeading>{t("files.named")}</GroupHeading>
                  {named.map((path) => (
                    <FileEntry key={path} path={path} where change={changed.get(path)} />
                  ))}
                </View>
              ) : asker.canAsk ? (
                <Words size="small" tone="quiet" center>
                  {t("files.notFound")}
                </Words>
              ) : null}
            </>
          ) : (
            <>
              <Suggestion organizer={organizer} />
              {asker.earlier ? (
                <Card
                  label={asker.earlier.question}
                  onPress={() => setSearch(asker.earlier?.question ?? "")}
                >
                  <View layout="row" gap="regular">
                    <Glyph name="ask" size={18} tone="celadon" />
                    <View fill>
                      <Words size="tiny" tone="quiet">
                        {t("files.ask.earlier")}
                      </Words>
                      <Words size="small" face="strong" lines={1}>
                        {asker.earlier.question}
                      </Words>
                    </View>
                  </View>
                </Card>
              ) : null}
              <Listing files={files} />
            </>
          )
        }
      </Loaded>
    </Scroll>
  );
}
