import { evidenceMedia } from "@porcelain/client";
import {
  type Comment,
  type CommentTarget,
  type Evidence,
  isSettled,
  type ChangeSide,
  changeSides,
} from "@porcelain/contracts";
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@quintal/ui/shadcn/attachment";
import { useState, type CSSProperties, type MouseEvent } from "react";
import { ProofDiscussion } from "@/features/comments/proof-discussion.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";

type EvidenceTarget = Extract<CommentTarget, { on: "evidence" }>;
type Spot = Pick<EvidenceTarget, "side" | "point">;

export function PictureProof({
  item,
  ticket,
  comments,
}: {
  item: Evidence;
  ticket: string;
  comments: readonly Comment[];
}) {
  const { t } = useLanguage();
  const [zoomed, setZoomed] = useState(false);
  const [writing, setWriting] = useState<Spot>();
  const names = { before: t("evidence.before"), after: t("evidence.after") };
  const pictures = changeSides.flatMap((side) => {
    const media = evidenceMedia(ticket, item, side);
    return media ? [{ side, name: names[side], look: media.look, src: media.src }] : [];
  });
  const pins = comments.flatMap((comment, index) => {
    const target = targetOf(comment);
    return target?.point && !isSettled(comment)
      ? [{ id: comment.id, side: target.side, point: target.point, label: String(index + 1) }]
      : [];
  });
  const about = (comment: Comment) => {
    const target = targetOf(comment);
    const picture = pictures.find(({ side }) => side === target?.side);
    if (!target || !picture) return null;
    const number = String(comments.indexOf(comment) + 1);
    return (
      <Attachment size="xs">
        <AttachmentMedia variant="image">
          <img src={picture.src} alt="" />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>{picture.name}</AttachmentTitle>
          <AttachmentDescription>
            {target.point ? t("comment.spot", { number }) : t("comment.wholePicture")}
          </AttachmentDescription>
        </AttachmentContent>
      </Attachment>
    );
  };
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto p-4">
        <div
          className={
            zoomed ? "flex gap-4" : "grid items-start gap-4 wide:grid-flow-col wide:auto-cols-fr"
          }
        >
          {pictures.map(({ side, name, look, src }) => (
            <figure key={side} className={zoomed ? "shrink-0" : ""}>
              <figcaption className="pb-3 text-sm">
                <span className="block font-semibold">{name}</span>
                <span className="text-muted-foreground">{look}</span>
              </figcaption>
              <button
                type="button"
                aria-label={t("comment.spotOn", { side: name })}
                onClick={(event) => setWriting(spotPressed(side, event))}
                className="relative block cursor-crosshair"
              >
                <img
                  src={src}
                  alt={look || `${item.title}, ${name}`}
                  className={`rounded-lg border bg-raised ${zoomed ? "max-w-none" : "w-full"}`}
                />
                {pins
                  .filter((pin) => pin.side === side)
                  .map(({ id, point, label }) => (
                    <Pin key={id} point={point} label={label} />
                  ))}
                {writing?.side === side && writing.point ? (
                  <Pin point={writing.point} label="+" />
                ) : null}
              </button>
            </figure>
          ))}
        </div>
      </div>
      <ProofDiscussion
        comments={comments}
        draft={`evidence ${item.id}`}
        target={{ on: "evidence", evidenceId: item.id, ...writing }}
        writing={writing !== undefined}
        onWriting={(open) => setWriting(open ? {} : undefined)}
        hint={writing?.side ? t("comment.about.spot", { side: names[writing.side] }) : undefined}
        headed={about}
      >
        <Button aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>
          {t(zoomed ? "evidence.fit" : "evidence.fullSize")}
        </Button>
      </ProofDiscussion>
    </div>
  );
}

export const targetOf = ({ target }: Comment) => (target.on === "evidence" ? target : undefined);

function spotPressed(side: ChangeSide, event: MouseEvent<HTMLElement>): Spot {
  if (event.detail === 0) return { side };
  const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
  const share = (at: number, size: number) => Math.min(1, Math.max(0, at / size));
  return {
    side,
    point: { x: share(event.clientX - left, width), y: share(event.clientY - top, height) },
  };
}

function Pin({ point, label }: { point: NonNullable<Spot["point"]>; label: string }) {
  const place = { "--x": `${point.x * 100}%`, "--y": `${point.y * 100}%` } as CSSProperties;
  return (
    <span
      aria-hidden="true"
      style={place}
      className="pointer-events-none absolute top-(--y) left-(--x) grid size-6 -translate-1/2 place-items-center rounded-full border-2 border-paper bg-celadon-ink text-xs font-semibold text-paper shadow-key"
    >
      {label}
    </span>
  );
}
