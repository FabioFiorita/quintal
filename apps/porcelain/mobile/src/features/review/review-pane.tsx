import { needsYou } from "@porcelain/client";
import type { ChangeScope, TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Button, Glyph, Note, Quiet, Scroll, View, Words } from "../../ui/index.ts";
import { GroupTray } from "../changes/group-tray.tsx";
import { Maker, NotGrouped } from "../changes/grouping.tsx";
import { type Review, useReview } from "../changes/use-review.ts";
import { SendBar } from "../claims/send-bar.tsx";
import { Failure, Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { Briefing } from "./briefing.tsx";
import { NeedsYou } from "./needs-you.tsx";
import { ReviewHeader } from "./review-header.tsx";
import { WholeChange } from "./whole-change.tsx";

export function ReviewPane({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { target } = usePlace();
  const [scope, setScope] = useState<ChangeScope>(target.scope ?? "topic");
  const review = useReview(scope);
  const { find, attachedTo } = review;
  return (
    <>
      <Scroll paper tight refresh={review.query.refetch}>
        <ReviewHeader review={review} onScope={setScope} />
        {review.problem ? (
          <Note>
            <Failure error={review.problem} />
          </Note>
        ) : null}
        {find ? null : (
          <>
            <Briefing detail={detail} />
            <NeedsYou needs={needsYou(t, detail.claims)} />
            <WholeChange attached={attachedTo(undefined)} />
          </>
        )}
        <Loaded query={review.query}>
          {({ files, related }) =>
            files.length === 0 ? (
              <Quiet
                title={t("changes.none")}
                body={t(scope === "topic" ? "changes.none.topic" : "changes.none.working")}
              />
            ) : (
              <>
                {related || find ? null : <NotGrouped />}
                <Groups review={review} />
                {find ? null : <Supporting review={review} />}
                {related && review.byChange ? <Maker related={related} /> : null}
              </>
            )
          }
        </Loaded>
      </Scroll>
      <SendBar topic={detail.topic} claims={detail.claims} />
    </>
  );
}

const nothing = { claims: [], evidence: [] };

function Groups({ review }: { review: Review }) {
  const { t } = useLanguage();
  const { groups, find, attachedTo, words } = review;
  if (groups.length === 0) {
    return find ? (
      <Quiet title={t("files.notFound")} />
    ) : (
      <Quiet title={words.left} body={t("changes.allReviewed.body")} />
    );
  }
  return groups.map((group) => (
    <GroupTray
      key={group.key}
      group={group}
      attached={find ? nothing : attachedTo(group.key)}
      review={review}
    />
  ));
}

function Supporting({ review: { supporting, hides, words, support } }: { review: Review }) {
  if (supporting === 0) return null;
  return (
    <View layout="row" gap="regular" ground="sunk" pad="all">
      <Glyph name={hides ? "eyeOff" : "eye"} tone="quiet" />
      <View fill>
        <Words size="small" tone="quiet" live>
          {words.supporting}
        </Words>
      </View>
      <Button
        kind="secondary"
        size="compact"
        label={words.toggle}
        onPress={() => support(hides ? "shown" : "hidden")}
      />
    </View>
  );
}
