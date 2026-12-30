import { filesLike, targetOn, useSampledFile } from "@porcelain/client";
import { useState } from "react";
import type { TextInputInstance } from "react-native";
import { useLanguage } from "../../language.ts";
import { ChatScreen, MessageField, useFocusOnceOpen } from "../../ui/index.ts";
import { AboutLines } from "../comments/about.tsx";
import { useDraft } from "../comments/drafts.ts";
import { Loaded, NothingHere } from "../loaded.tsx";
import { useSampleComments } from "./kept-comments.ts";
import { useSamplesPlace } from "./place.ts";
import { Reach, type Reaches } from "./reach.tsx";
import { useSampleHere } from "./sampled-file.tsx";

export function SampleCommentScreen() {
  const { t } = useLanguage();
  const { query, shown } = useSampleHere();
  return (
    <Loaded query={query}>
      {() => (shown ? <Writing {...shown} /> : <NothingHere title={t("failure.notFound")} />)}
    </Loaded>
  );
}

function Writing({
  look: { area, headSha },
  sample,
  path,
}: NonNullable<ReturnType<typeof useSampleHere>["shown"]>) {
  const { t } = useLanguage();
  const { projectId, from, to, back } = useSamplesPlace();
  const { add } = useSampleComments(projectId);
  const draft = useDraft({ id: `samples ${path}`, topicId: projectId });
  const field = useFocusOnceOpen<TextInputInstance>(true);
  const alike = filesLike(sample, path);
  const [reach, setReach] = useState<Reaches>(alike.length > 0 ? "all" : "one");
  const lines = { startLine: Number(from), endLine: Number(to) };
  const { data: file } = useSampledFile(projectId, area, path);
  if (!file || !draft.loaded) return null;
  const about = targetOn({ path, hunks: [], before: null, after: file.content }, null, {
    side: "after",
    ...lines,
  });
  return (
    <ChatScreen
      footer={
        <>
          <Reach alike={alike} value={reach} onChange={setReach} />
          <MessageField
            ref={field}
            labels={{ message: t("samples.comments.write"), send: t("samples.comments.add") }}
            placeholder={t("samples.comments.write")}
            returnKey="newLine"
            text={draft.text}
            onChange={draft.write}
            onSend={() => {
              add({
                area,
                part: sample.part,
                headSha,
                path,
                ...lines,
                body: draft.text.trim(),
                alike: reach === "all" ? alike : [],
              });
              draft.remove();
              back();
            }}
          />
        </>
      }
    >
      <AboutLines target={about} onShow={undefined} />
    </ChatScreen>
  );
}
