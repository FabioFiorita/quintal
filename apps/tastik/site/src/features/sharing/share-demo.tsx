"use client";

import { useLoop } from "@quintal/landing/web";
import { translator, type Locale } from "@tastik/i18n";
import { Name, Panel, Row, Tick } from "../../ui/demo-parts.tsx";

interface Side {
  ticked: boolean;
  added: boolean;
  note?: "ticked" | "added";
}

const steps: { you: Side; friend: Side }[] = [
  { you: { ticked: false, added: false }, friend: { ticked: false, added: false } },
  { you: { ticked: true, added: false }, friend: { ticked: false, added: false } },
  { you: { ticked: true, added: false }, friend: { ticked: true, added: false, note: "ticked" } },
  { you: { ticked: true, added: false }, friend: { ticked: true, added: true, note: "ticked" } },
  { you: { ticked: true, added: true, note: "added" }, friend: { ticked: true, added: true } },
  { you: { ticked: true, added: true, note: "added" }, friend: { ticked: true, added: true } },
  { you: { ticked: true, added: true, note: "added" }, friend: { ticked: true, added: true } },
];

export function ShareDemo({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const { ref, step } = useLoop<HTMLDivElement>(steps.length, 1300);
  const state = steps[step] ?? steps[0]!;
  const friend = t("share.friend");
  const added = t("share.added");
  const coffee = t("try.groceries.coffee");
  const rest = [t("try.groceries.bananas"), t("try.groceries.soap")];

  function screen(person: string, side: Side) {
    return (
      <div className="grid min-w-0 content-start gap-2">
        <p className="flex items-center gap-2 text-sm font-medium">
          <span className="grid size-7 place-content-center rounded-full bg-primary/15 text-xs font-bold text-selected">
            {person.slice(0, 1)}
          </span>
          {person}
        </p>
        <Panel title={t("try.groceries.name")} className="px-3">
          <p className="h-7">
            {side.note ? (
              <span
                key={side.note}
                className="inline-block max-w-full animate-arrive truncate rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-selected"
              >
                {side.note === "ticked"
                  ? t("share.ticked", { item: coffee })
                  : t("share.friendAdded", { name: friend, item: added })}
              </span>
            ) : null}
          </p>
          <ul>
            <Row>
              <Tick done />
              <Name done>{t("try.groceries.bread")}</Name>
            </Row>
            <Row>
              <Tick done={side.ticked} />
              <Name done={side.ticked}>{coffee}</Name>
            </Row>
            {rest.map((item) => (
              <Row key={item}>
                <Tick done={false} />
                <Name>{item}</Name>
              </Row>
            ))}
            {side.added ? (
              <Row className="animate-arrive">
                <Tick done={false} />
                <Name>{added}</Name>
              </Row>
            ) : null}
          </ul>
        </Panel>
      </div>
    );
  }

  return (
    <div ref={ref} aria-hidden="true" className="grid min-h-84 grid-cols-2 items-start gap-3">
      {screen(t("share.you"), state.you)}
      {screen(friend, state.friend)}
    </div>
  );
}
