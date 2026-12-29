import { useTopic, useComments } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import {
  ChatScreen,
  IconPress,
  Quiet,
  Strip,
  useFocusOnceOpen,
  View,
  Words,
} from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { Loaded } from "../loaded.tsx";
import { About } from "./about.tsx";
import { Composer } from "./composer.tsx";
import { useDraft } from "./drafts.ts";
import type { SheetParams } from "./open-comment.ts";
import { useShowPlace } from "./show-place.ts";
import { Thread } from "./thread.tsx";

export function CommentScreen() {
  const { topicId, ids, draft } = useLocalSearchParams<SheetParams & Record<string, string>>();
  return (
    <Loaded query={useTopic(topicId)}>
      {(detail) =>
        draft ? <NewComment id={draft} detail={detail} /> : <Threads ids={ids} detail={detail} />
      }
    </Loaded>
  );
}

function useAboutPlace(topicId: string) {
  const { over } = useLocalSearchParams<{ over?: "proof" }>();
  return useShowPlace(topicId, over);
}

function NewComment({ id, detail }: { id: string; detail: TopicDetail }) {
  const router = useRouter();
  const { topic } = detail;
  const { targetOf, show } = useAboutPlace(topic.id);
  const { target } = useDraft({ id, topicId: topic.id });
  const field = useFocusOnceOpen(true);
  const [about] = useState(target);
  if (!about) return null;
  const place = targetOf(about, undefined);
  return (
    <ChatScreen
      footer={
        <Composer
          ref={field}
          draft={id}
          topicId={topic.id}
          about={{ target: about }}
          onKept={() => router.back()}
        />
      }
    >
      <About target={about} detail={detail} onShow={place && (() => show(place))} />
    </ChatScreen>
  );
}

function Threads({ ids = "", detail }: { ids: string | undefined; detail: TopicDetail }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { format } = useCounts();
  const { topic } = detail;
  const { targetOf, show } = useAboutPlace(topic.id);
  const comments = useComments(topic.id);
  const every = ids.split(" ").flatMap((id) => comments.find((one) => one.id === id) ?? []);
  const [at, setAt] = useState(0);
  const comment = every[at];
  if (!comment) return <Quiet title={t("failure.notFound")} />;
  const place = targetOf(comment.target, comment.id);
  const leave = () => (at + 1 < every.length ? setAt(at + 1) : router.back());
  return (
    <>
      {every.length > 1 ? (
        <Strip look="sunk">
          <View fill>
            <Words size="small" tone="quiet" even>
              {t("proof.step", { at: format(at + 1), total: format(every.length) })}
            </Words>
          </View>
          <IconPress
            glyph="previous"
            label={t("proof.previous")}
            disabled={at === 0}
            onPress={() => setAt(at - 1)}
          />
          <IconPress
            glyph="next"
            label={t("proof.next")}
            disabled={at + 1 === every.length}
            onPress={() => setAt(at + 1)}
          />
        </Strip>
      ) : null}
      <Thread
        key={comment.id}
        comment={comment}
        detail={detail}
        onShow={place && (() => show(place))}
        onDone={leave}
      />
    </>
  );
}
