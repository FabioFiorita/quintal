import { useMedia } from "@porcelain/client";
import {
  explainerKinds,
  explainerMessageSchema,
  type ExplainerTheme,
  type TopicDetail,
} from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import {
  Card,
  Chip,
  ChipRow,
  LivePage,
  Quiet,
  Scroll,
  StatusMark,
  useDark,
  View,
  Words,
} from "../../ui/index.ts";
import { Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

export function ExplainerPane({ detail }: { detail: TopicDetail }) {
  const { topic, explainers, claims } = detail;
  const { t } = useLanguage();
  const { target, prove } = usePlace();
  const ticket = useMedia(topic.id);
  const theme: ExplainerTheme = { porcelain: "theme", theme: useDark() ? "dark" : "light" };
  const [firstTheme] = useState(theme.theme);
  const page = explainerKinds
    .map((kind) => explainers.find((explainer) => explainer.kind === kind))
    .find((explainer) => explainer !== undefined);

  const hear = (data: unknown) => {
    const { data: asked } = explainerMessageSchema.safeParse(data);
    if (!asked) return;
    if ("claim" in asked) {
      if (claims.some(({ id }) => id === asked.claim)) prove({ claim: asked.claim });
    } else if ("commit" in asked) prove({ commit: asked.commit, path: asked.path });
    else prove({ path: asked.path, from: asked.startLine, to: asked.endLine });
  };

  if (!page) return <Walkthrough detail={detail} />;
  return (
    <>
      <View fill>
        <Loaded query={ticket}>
          {(path) => (
            <LivePage
              key={`${page.kind} ${page.updatedAt}`}
              folder={`${path}/explainer/${page.kind}/`}
              page={`${page.entry}?theme=${firstTheme}`}
              title={page.title}
              loading={t("phone.loading")}
              message={theme}
              onMessage={hear}
            />
          )}
        </Loaded>
      </View>
      {claims.length > 0 ? (
        <ChipRow label={t("explainer.claims")} bottom>
          {claims.map(({ id, title, status }) => (
            <Chip
              key={id}
              label={title}
              selected={target.claim === id}
              mark={<StatusMark mark={status} size={16} />}
              onPress={() => prove({ claim: id })}
            />
          ))}
        </ChipRow>
      ) : null}
    </>
  );
}

function Walkthrough({ detail: { topic, claims } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { target, prove } = usePlace();
  if (claims.length === 0 && !topic.summary) {
    return <Quiet title={t("explainer.none.title")} body={t("explainer.none.body")} />;
  }
  return (
    <Scroll paper>
      <View gap="small">
        <Words size="huge" face="heading" heading>
          {topic.title}
        </Words>
        <Words tone="quiet">{topic.summary}</Words>
      </View>
      <View gap="small">
        {claims.map(({ id, title, statement, status }) => (
          <Card
            key={id}
            look={target.claim === id ? "chosen" : "plain"}
            label={title}
            onPress={() => prove({ claim: id })}
          >
            <View layout="top" gap="regular">
              <StatusMark mark={status} size={20} />
              <View fill gap="tight">
                <Words face="strong">{title}</Words>
                <Words tone="quiet">{statement}</Words>
              </View>
            </View>
          </Card>
        ))}
      </View>
    </Scroll>
  );
}
