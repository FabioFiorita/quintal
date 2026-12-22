import {
  TastikApiError,
  TastikOfflineError,
  useList,
  useOrganizing,
  type OrganizedChange,
} from "@tastik/client";
import { isDone, type Item, type ListDetail, type Tag } from "@tastik/contracts";
import { numbers, organizeCounts, resetDays, type Locale, type Translate } from "@tastik/i18n";
import { View } from "react-native";
import {
  ActionScreen,
  Checkbox,
  Loading,
  MainAction,
  Row,
  Rows,
  SecondaryAction,
  Text,
  useGoBack,
  useLanguage,
  useWhenReady,
  WaitingBar,
} from "../../ui/index.ts";
import { useAiConsent } from "../ai/consent.ts";
import { linkHost } from "../edit-item/draft.ts";
import { aiProblemMessage, changeProblem } from "../lists/problems.ts";
import { TagPill } from "../tags/tag-pill.tsx";

const expectedAnswer = { item: 3000, list: 8000 };

export function OrganizeScreen({ listId, itemId }: { listId: string; itemId?: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  if (!list.data) return <Loading label={t("capture.organize")} />;
  return <Organizing detail={list.data} itemId={itemId} />;
}

function Organizing({ detail, itemId }: { detail: ListDetail; itemId: string | undefined }) {
  const { t, locale } = useLanguage();
  const close = useGoBack();
  const afterConsent = useAiConsent();
  const organizing = useOrganizing(detail, itemId);
  const counted = organizeCounts(t, locale);
  const { items, changes, readingError, requests, accepted, unread } = organizing;
  const start = async () => {
    if (!(await afterConsent(organizing.read))) close();
  };
  useWhenReady(items.length > 0 ? detail.id : undefined, () => void start());

  if (readingError) {
    return (
      <Outcome
        title={readingProblem(t, locale, readingError, requests)}
        action={
          reachedLimit(readingError)
            ? { label: t("app.close"), onPress: close }
            : { label: t("app.retry"), onPress: () => void start() }
        }
      />
    );
  }
  if (items.length === 0 || (changes?.length === 0 && unread === 0)) {
    const completedStay = itemId === undefined && detail.items.some(isDone);
    return (
      <Outcome
        title={t(itemId === undefined ? "organize.allFine" : "organize.itemFine")}
        details={[
          items.length === 0 ? t("organize.noRequest") : undefined,
          completedStay ? t("organize.completedStay") : undefined,
        ]}
        action={{ label: t("app.close"), onPress: close }}
      />
    );
  }
  if (!changes) return <Reading items={items} oneItem={itemId !== undefined} />;
  if (changes.length === 0) {
    return (
      <Outcome
        title={counted("unread", unread)}
        action={{ label: t("app.retry"), onPress: () => void start() }}
      />
    );
  }

  const apply = {
    onPress: () => organizing.accept(close),
    loading: organizing.accepting,
    problem: changeProblem(t, organizing.acceptingError),
  };
  const [change] = changes;
  if (itemId !== undefined && change) {
    return (
      <ActionScreen>
        <ItemPreview change={change} tags={detail.tags} />
        <MainAction label={t("organize.apply")} {...apply} />
        <SecondaryAction
          label={t("organize.keep")}
          onPress={close}
          disabled={organizing.accepting}
        />
      </ActionScreen>
    );
  }
  return (
    <ActionScreen
      header={
        <View className="gap-1 pb-3">
          <Text variant="quiet">{t("organize.tapToLeave")}</Text>
          {unread === 0 ? null : <Text variant="quiet">{counted("unread", unread)}</Text>}
        </View>
      }
    >
      <Rows>
        {changes.map((shown) => (
          <ChangeRow
            key={shown.edit.id}
            change={shown}
            tags={detail.tags}
            checked={!organizing.isLeft(shown.edit.id)}
            disabled={organizing.accepting}
            onToggle={() => organizing.toggle(shown.edit.id)}
          />
        ))}
      </Rows>
      <MainAction label={counted("apply", accepted)} disabled={accepted === 0} {...apply} />
    </ActionScreen>
  );
}

function reachedLimit(error: unknown) {
  return error instanceof TastikApiError && error.body.error === "ai_limit_reached";
}

function readingProblem(t: Translate, locale: Locale, error: unknown, requests: number) {
  const body = error instanceof TastikApiError ? error.body : undefined;
  if (requests > 1 && body?.error === "ai_limit_reached") {
    return t("organize.notEnough", {
      requests: numbers(locale)(requests),
      date: resetDays(locale)(body.resetsAt),
    });
  }
  if (!body && !(error instanceof TastikOfflineError)) return t("organize.failed");
  return aiProblemMessage(t, locale, error, "organize.failed") ?? t("paywall.changeRequired");
}

function Outcome({
  title,
  details,
  action,
}: {
  title: string;
  details?: readonly (string | undefined)[];
  action: { label: string; onPress: () => void };
}) {
  return (
    <ActionScreen>
      <View className="gap-2 py-4" accessibilityLiveRegion="polite">
        <Text variant="heading" center>
          {title}
        </Text>
        {details?.map((detail) =>
          detail ? (
            <Text key={detail} variant="quiet" center>
              {detail}
            </Text>
          ) : null,
        )}
      </View>
      <MainAction {...action} />
    </ActionScreen>
  );
}

function Reading({ items, oneItem }: { items: readonly Item[]; oneItem: boolean }) {
  const { t, locale } = useLanguage();
  const step = t(oneItem ? "organize.reading" : "organize.readingAll");
  const progress = (
    <View className="gap-3" accessibilityLiveRegion="polite">
      <WaitingBar label={step} expected={oneItem ? expectedAnswer.item : expectedAnswer.list} />
      <Text variant="quiet" center>
        {step}
      </Text>
    </View>
  );
  const waiting = (
    <View className="opacity-60">
      <Rows>
        {items.map((item) => (
          <Row key={item.id}>
            <View className="flex-1 px-1 py-2">
              <Text lines={3}>{item.name}</Text>
            </View>
          </Row>
        ))}
      </Rows>
    </View>
  );
  if (oneItem) {
    return (
      <ActionScreen>
        {waiting}
        {progress}
      </ActionScreen>
    );
  }
  return (
    <ActionScreen
      header={
        <View className="gap-4 pb-3">
          <Text variant="quiet">{organizeCounts(t, locale)("toOrganize", items.length)}</Text>
          {progress}
        </View>
      }
    >
      {waiting}
    </ActionScreen>
  );
}

function Details({ change, tags }: { change: OrganizedChange; tags: readonly Tag[] }) {
  const { notes, url, tagId } = change.edit;
  const tag = tags.find(({ id }) => id === tagId);
  return (
    <>
      {tag ? <TagPill name={tag.name} /> : null}
      {notes ? (
        <Text variant="quiet" lines={4}>
          {notes}
        </Text>
      ) : null}
      {url ? (
        <Text variant="quiet" lines={1}>
          {linkHost(url)}
        </Text>
      ) : null}
    </>
  );
}

function ItemPreview({ change, tags }: { change: OrganizedChange; tags: readonly Tag[] }) {
  const { t } = useLanguage();
  const { before, edit } = change;
  return (
    <>
      <View className="gap-1.5">
        <Text variant="section">{t("organize.before")}</Text>
        <Text variant="quiet">{before.name}</Text>
      </View>
      <View className="gap-1.5">
        <Text variant="section">{t("organize.after")}</Text>
        <Rows>
          <Row>
            <View className="flex-1 gap-0.5 px-1 py-2">
              <Text>{edit.name ?? before.name}</Text>
              <Details change={change} tags={tags} />
            </View>
          </Row>
        </Rows>
      </View>
    </>
  );
}

function ChangeRow({
  change,
  tags,
  checked,
  disabled,
  onToggle,
}: {
  change: OrganizedChange;
  tags: readonly Tag[];
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const { t } = useLanguage();
  const { before, edit } = change;
  const name = edit.name ?? before.name;
  const label = t("bulk.selectItem", { name });
  return (
    <Row label={label} onPress={onToggle} disabled={disabled}>
      <View className="self-start pt-0.5">
        <Checkbox checked={checked} label={label} onChange={onToggle} />
      </View>
      <View className={`flex-1 gap-0.5 py-2 ${checked ? "" : "opacity-50"}`}>
        {edit.name === undefined ? null : (
          <Text variant="quiet" lines={4}>
            {before.name}
          </Text>
        )}
        <Text variant="label">{name}</Text>
        <Details change={change} tags={tags} />
      </View>
    </Row>
  );
}
