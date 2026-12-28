import { useMedia } from "@porcelain/client";
import {
  explainerKinds,
  explainerMessageSchema,
  type ExplainerTheme,
  type TopicDetail,
} from "@porcelain/contracts";
import { useState } from "react";
import { useAppearance } from "@/appearance.ts";
import { Loaded } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Chip } from "@/ui/chip.tsx";
import { Quiet } from "@/ui/notice.tsx";
import { Row } from "@/ui/row.tsx";
import { SandboxedPage } from "@/ui/sandboxed-page.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";

export function ExplainerPane({ detail }: { detail: TopicDetail }) {
  const { topic, explainers, claims } = detail;
  const { t } = useLanguage();
  const { place, show } = usePlace();
  const ticket = useMedia(topic.id);
  const { dark } = useAppearance();
  const [firstTheme] = useState(dark ? "dark" : "light");
  const page = explainerKinds
    .map((kind) => explainers.find((explainer) => explainer.kind === kind))
    .find((explainer) => explainer !== undefined);
  const theme: ExplainerTheme = { porcelain: "theme", theme: dark ? "dark" : "light" };

  const hear = (data: unknown) => {
    const { data: asked } = explainerMessageSchema.safeParse(data);
    if (!asked) return;
    if ("claim" in asked) {
      if (claims.some(({ id }) => id === asked.claim)) show({ claim: asked.claim });
    } else if ("commit" in asked) show({ commit: asked.commit, path: asked.path });
    else show({ path: asked.path, from: asked.startLine, to: asked.endLine ?? asked.startLine });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        {page ? (
          <Loaded query={ticket}>
            {(path) => (
              <SandboxedPage
                key={`${page.kind} ${page.updatedAt}`}
                src={`${path}/explainer/${page.kind}/${page.entry}?theme=${firstTheme}`}
                title={page.title}
                message={theme}
                onMessage={hear}
              />
            )}
          </Loaded>
        ) : (
          <Walkthrough detail={detail} />
        )}
      </div>
      {page && claims.length > 0 ? (
        <ul
          aria-label={t("explainer.claims")}
          className="flex h-12 shrink-0 items-center gap-1.5 overflow-x-auto border-t bg-sunk px-3 [scrollbar-width:none]"
        >
          {claims.map(({ id, title, status }) => (
            <li key={id} className="shrink-0">
              <Chip selected={place.claim === id} onClick={() => show({ claim: id })}>
                <StatusMark mark={status} />
                <span className="max-w-60 truncate">{title}</span>
              </Chip>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Walkthrough({ detail: { topic, claims } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { place, show } = usePlace();
  if (claims.length === 0 && !topic.summary) {
    return (
      <Quiet title={t("explainer.none.title")}>
        <p className="text-muted-foreground">{t("explainer.none.body")}</p>
      </Quiet>
    );
  }
  return (
    <div className="h-full overflow-y-auto overscroll-contain px-2 py-6 wide:px-3">
      <h2 className="px-3 text-3xl font-semibold text-balance">{topic.title}</h2>
      <p className="mt-2 px-3 text-base text-muted-foreground">{topic.summary}</p>
      <ol className="mt-5">
        {claims.map(({ id, title, statement, status }) => (
          <li key={id}>
            <Row
              selected={(place.claim ?? claims[0]?.id) === id}
              onClick={() => show({ claim: id })}
              className="gap-3 py-3"
            >
              <StatusMark mark={status} className="mt-1" />
              <span className="flex-1 text-base">
                <span className="block font-semibold">{title}</span>
                <span className="block text-muted-foreground">{statement}</span>
              </span>
            </Row>
          </li>
        ))}
      </ol>
    </div>
  );
}
