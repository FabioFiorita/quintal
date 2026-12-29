import type { TopicDetail } from "@porcelain/contracts";
import { Banner } from "@/features/proof/banner.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Conversation } from "./conversation.tsx";
import { lookingAt } from "./looking-at.ts";
import { NewConversation } from "./new-conversation.tsx";

export function AskPane({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { topicId, place, show } = usePlace();
  const { project } = detail;
  return (
    <div className="flex h-full flex-col">
      <Banner why={t("ask.title")} title={project.name}>
        <NewConversation projectId={project.id} topicId={topicId} />
      </Banner>
      <div className="min-h-0 flex-1">
        <Conversation
          projectId={project.id}
          topicId={topicId}
          lookingAt={lookingAt(place, detail)}
          opened={place}
          onOpen={(source) => show({ ...source, ask: "behind" })}
        />
      </div>
    </div>
  );
}
