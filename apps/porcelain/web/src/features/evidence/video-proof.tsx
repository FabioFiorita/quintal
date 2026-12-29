import { evidenceMedia, useMachine } from "@porcelain/client";
import type { Comment, Evidence } from "@porcelain/contracts";
import { clock } from "@porcelain/contracts/rules";
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@quintal/ui/shadcn/attachment";
import { useMediaQuery } from "@quintal/ui/web";
import { useRef, useState } from "react";
import { ProofDiscussion } from "@/features/comments/proof-discussion.tsx";
import { useLanguage } from "@/language.tsx";
import { useKept } from "@/ui/hooks/use-kept.ts";
import { PlayIcon } from "@/ui/icons.ts";
import { Quiet } from "@/ui/notice.tsx";
import { type TwinControls, twinLayouts, TwinPlayer } from "@/ui/twin-player.tsx";
import { targetOf } from "./picture-proof.tsx";

export function VideoProof({
  item,
  ticket,
  comments,
  onRetry,
  staysHome,
}: {
  item: Evidence;
  ticket: string;
  comments: readonly Comment[];
  onRetry: () => Promise<unknown>;
  staysHome: boolean;
}) {
  const { t } = useLanguage();
  const wide = useMediaQuery("(min-width: 900px)");
  const [layout, setLayout] = useKept("porcelain.videos", twinLayouts);
  const player = useRef<TwinControls>(null);
  const [writing, setWriting] = useState<{ seconds?: number }>();
  const { seconds } = writing ?? {};

  const write = () => {
    const at = player.current?.pause() ?? 0;
    setWriting(at > 0 ? { seconds: at } : {});
  };
  const about = (comment: Comment) => {
    const at = targetOf(comment)?.seconds;
    if (at === undefined) {
      return <p className="text-xs text-muted-foreground">{t("comment.wholeVideo")}</p>;
    }
    const words = t("comment.about.moment", { time: clock(at) });
    return (
      <Attachment size="xs">
        <AttachmentMedia>
          <PlayIcon aria-hidden="true" />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>{words}</AttachmentTitle>
          <AttachmentDescription>{t("comment.playFrom")}</AttachmentDescription>
        </AttachmentContent>
        <AttachmentTrigger
          aria-label={`${words}. ${t("comment.playFrom")}`}
          onClick={() => player.current?.playFrom(at)}
        />
      </Attachment>
    );
  };
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        {staysHome ? (
          <StaysHome />
        ) : (
          <TwinPlayer
            ref={player}
            recordings={{
              before: evidenceMedia(ticket, item, "before"),
              after: evidenceMedia(ticket, item, "after"),
            }}
            layout={wide ? layout : "one"}
            onLayout={wide ? setLayout : undefined}
            onRetry={onRetry}
            words={{
              before: t("evidence.before"),
              after: t("evidence.after"),
              side: t("evidence.side"),
              play: t("evidence.play"),
              pause: t("evidence.pause"),
              position: t("evidence.position"),
              speed: t("evidence.speed"),
              missing: t("evidence.missing"),
              failed: t("evidence.failed"),
              retry: t("app.retry"),
              layout: t("evidence.layout"),
              beside: t("evidence.beside"),
              stacked: t("evidence.stacked"),
            }}
          />
        )}
      </div>
      <ProofDiscussion
        comments={comments}
        draft={`evidence ${item.id}`}
        target={{ on: "evidence", evidenceId: item.id, seconds }}
        writing={writing !== undefined}
        onWriting={(open) => (open ? write() : setWriting(undefined))}
        hint={
          seconds === undefined
            ? t("comment.wholeVideo")
            : t("comment.about.moment", { time: clock(seconds) })
        }
        headed={about}
      />
    </div>
  );
}

function StaysHome() {
  const { t } = useLanguage();
  const { data: machine } = useMachine();
  if (!machine) return null;
  return (
    <div className="flex h-full overflow-y-auto">
      <Quiet title={t("evidence.staysHere.title")}>
        <p className="text-pretty">{t("evidence.staysHere", { name: machine.name })}</p>
      </Quiet>
    </div>
  );
}
