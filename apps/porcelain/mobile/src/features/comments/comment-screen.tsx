import { useComments, useFilesLike, useTopic } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import type { TextInputInstance } from "react-native";
import { ChatScreen, HeaderActions, useFocusOnceOpen } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { Loaded, NothingHere } from "../loaded.tsx";
import { Reach, type Reaches } from "../samples/reach.tsx";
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
  const field = useFocusOnceOpen<TextInputInstance>(true);
  const [about] = useState(target);
  const alike = useFilesLike(topic.id, about?.on === "lines" ? about.path : "");
  const [reach, setReach] = useState<Reaches>("one");
  if (!about) return null;
  const place = targetOf(about, undefined);
  return (
    <ChatScreen
      footer={
        <>
          <Reach alike={alike} value={reach} onChange={setReach} />
          <Composer
            ref={field}
            draft={id}
            topicId={topic.id}
            about={{ target: about }}
            also={reach === "all" ? alike : []}
            onKept={() => router.back()}
          />
        </>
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
  if (!comment) return <NothingHere title={t("failure.notFound")} />;
  const place = targetOf(comment.target, comment.id);
  const leave = () => (at + 1 < every.length ? setAt(at + 1) : router.back());
  return (
    <>
      {every.length > 1 ? (
        <>
          <Stack.Screen
            options={{
              title: t("proof.step", { at: format(at + 1), total: format(every.length) }),
            }}
          />
          <HeaderActions
            actions={[
              ...(at === 0
                ? []
                : [
                    {
                      icon: "previous" as const,
                      label: t("proof.previous"),
                      onPress: () => setAt(at - 1),
                    },
                  ]),
              ...(at + 1 === every.length
                ? []
                : [
                    { icon: "next" as const, label: t("proof.next"), onPress: () => setAt(at + 1) },
                  ]),
            ]}
          />
        </>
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
