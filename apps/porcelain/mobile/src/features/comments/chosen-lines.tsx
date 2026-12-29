import { excerptOf, lineWords, type LinesTarget, type Patched } from "@porcelain/client";
import { createContext, use, useState, type ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { Bar, Button, type CodeRange, IconPress, View, Words } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";
import { useProofComments } from "./open-comment.ts";

interface Chosen {
  readonly at: string;
  readonly anchor: number;
  readonly target: LinesTarget;
}

const Choosing = createContext<{
  chosen: Chosen | undefined;
  choose: (chosen: Chosen | undefined) => void;
}>({ chosen: undefined, choose: () => undefined });

export function ChoosingLines({ children }: { children: ReactNode }) {
  const [chosen, choose] = useState<Chosen>();
  return <Choosing value={{ chosen, choose }}>{children}</Choosing>;
}

const useAt = () => {
  const { claim, cite, path } = usePlace().target;
  return `${path} ${claim} ${cite}`;
};

export function useChosenLines(patched: Patched, oldPath: string | null) {
  const { chosen, choose } = use(Choosing);
  const at = useAt();
  const target = chosen?.at === at ? chosen.target : undefined;
  const press = (side: CodeRange["side"], line: number) => {
    const again = target?.side === side ? chosen : undefined;
    if (again && target?.startLine === target?.endLine && line === again.anchor) {
      return choose(undefined);
    }
    const anchor = again?.anchor ?? line;
    const range = { side, startLine: Math.min(anchor, line), endLine: Math.max(anchor, line) };
    const path = side === "before" ? (oldPath ?? patched.path) : patched.path;
    const excerpt = excerptOf(patched[side], range);
    choose({ at, anchor, target: { on: "lines", path, ...range, excerpt } });
  };
  return { chosen: target, press };
}

export function OrLinesBar({ children }: { children?: ReactNode }) {
  const { t } = useLanguage();
  const { chosen, choose } = use(Choosing);
  const { write } = useProofComments();
  const at = useAt();
  if (chosen?.at !== at) return children;
  const { target } = chosen;
  return (
    <Bar>
      <View layout="row" gap="small">
        <View fill>
          <Words size="small" face="strong" live>
            {lineWords(t, target)}
          </Words>
          <Words size="tiny" tone="quiet">
            {t("comment.moreLines.phone")}
          </Words>
        </View>
        <IconPress glyph="close" label={t("comment.cancel")} onPress={() => choose(undefined)} />
      </View>
      <Button
        label={t("claim.comment")}
        onPress={() => {
          choose(undefined);
          write(target);
        }}
      />
    </Bar>
  );
}
