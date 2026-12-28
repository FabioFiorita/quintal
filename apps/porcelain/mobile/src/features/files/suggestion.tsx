import type { Organizer } from "@porcelain/client";
import { type SuggestedChoice, suggestedPlaces } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Button, Glyph, Note, ReviewCircle, Tray, View, Words } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { Failure } from "../loaded.tsx";

const headings = {
  pinned: { glyph: "pin", words: "files.pin" },
  hidden: { glyph: "eyeOff", words: "files.hide" },
} as const;

export function Suggestion({ organizer }: { organizer: Organizer }) {
  const { t } = useLanguage();
  const { suggestion, working, failed, error, organize } = organizer;
  return (
    <>
      {working ? (
        <Words size="small" tone="quiet" live>
          {t("files.organize.working")}
        </Words>
      ) : null}
      {failed ? (
        <Note
          action={
            <Button kind="secondary" size="compact" label={t("app.retry")} onPress={organize} />
          }
        >
          {error ? (
            <Failure error={error} />
          ) : (
            <Words size="small">{t("files.organize.failed")}</Words>
          )}
        </Note>
      ) : null}
      {suggestion ? <Suggested items={suggestion.items} organizer={organizer} /> : null}
    </>
  );
}

function Suggested({
  items,
  organizer,
}: {
  items: readonly SuggestedChoice[];
  organizer: Organizer;
}) {
  const { t } = useLanguage();
  const [refused, setRefused] = useState<readonly string[]>([]);
  const wanted = items.map(({ path }) => path).filter((path) => !refused.includes(path));
  const body =
    items.length > 0
      ? t("files.suggestion.body", { name: organizer.maker ?? "" })
      : t("files.suggestion.none");
  return (
    <Tray done={false}>
      <View pad="all" gap="tight">
        <Words face="heading" heading>
          {t("files.suggestion.title")}
        </Words>
        <Words size="small" tone="quiet">
          {body}
        </Words>
      </View>
      {suggestedPlaces.map((place) => {
        const here = items.filter((item) => item.place === place);
        const { glyph, words } = headings[place];
        return here.length > 0 ? (
          <View key={place}>
            <View layout="row" gap="small" pad="all">
              <Glyph name={glyph} tone="quiet" />
              <Words size="tiny" face="strong" tone="quiet" heading>
                {t(words)}
              </Words>
            </View>
            <View gap="regular">
              {here.map((item) => (
                <SuggestedRow
                  key={item.path}
                  item={item}
                  checked={!refused.includes(item.path)}
                  onPress={() =>
                    setRefused(
                      refused.includes(item.path)
                        ? refused.filter((path) => path !== item.path)
                        : [...refused, item.path],
                    )
                  }
                />
              ))}
            </View>
          </View>
        ) : null;
      })}
      <View layout="row" gap="regular" pad="all">
        {items.length > 0 ? (
          <Button
            size="compact"
            label={t("files.suggestion.use")}
            disabled={wanted.length === 0}
            loading={organizer.answering}
            onPress={() => organizer.accept(wanted)}
          />
        ) : null}
        <Button
          kind="secondary"
          size="compact"
          label={t("files.suggestion.dismiss")}
          onPress={organizer.dismiss}
        />
      </View>
    </Tray>
  );
}

function SuggestedRow({
  item: { path, reason, files },
  checked,
  onPress,
}: {
  item: SuggestedChoice;
  checked: boolean;
  onPress: () => void;
}) {
  const counts = useCounts();
  return (
    <View layout="row" pad="side">
      <ReviewCircle checked={checked} label={path} onPress={onPress} />
      <View fill>
        <View layout="row" gap="small">
          <View fill>
            <Words
              size="small"
              face="strong"
              tone={checked ? "text" : "quiet"}
              lines={1}
              cut="head"
            >
              {path}
            </Words>
          </View>
          <Words size="tiny" tone="quiet" even>
            {counts.files(files)}
          </Words>
        </View>
        <Words size="small" tone="quiet">
          {reason}
        </Words>
      </View>
    </View>
  );
}
