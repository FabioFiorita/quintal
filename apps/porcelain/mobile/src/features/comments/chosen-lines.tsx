import { lineWords, type LinesTarget, type Patched, targetOn } from "@porcelain/client";
import { createContext, use, useState, type ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { Bar, Button, type CodeRange, IconPress, View, Words } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";
import { useProofComments } from "./open-comment.ts";

interface Chosen {
  readonly at: string;
  readonly anchor: number;
  readonly range: CodeRange;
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
  const shown = chosen?.at === at ? chosen.range : undefined;
  const press = (side: CodeRange["side"], line: number) => {
    const again = shown?.side === side ? chosen : undefined;
    if (again && shown?.startLine === shown?.endLine && line === again.anchor) {
      return choose(undefined);
    }
    const anchor = again?.anchor ?? line;
    const range = { side, startLine: Math.min(anchor, line), endLine: Math.max(anchor, line) };
    choose({ at, anchor, range, target: targetOn(patched, oldPath, range) });
  };
  return { chosen: shown, press };
}

export function useForgetLines() {
  const { choose } = use(Choosing);
  return () => choose(undefined);
}

export function OrLinesBar({ children }: { children?: ReactNode }) {
  const { t } = useLanguage();
  const { chosen, choose } = use(Choosing);
  const { write } = useProofComments();
  const at = useAt();
  if (chosen?.at !== at) return children;
  const { range, target } = chosen;
  return (
    <Bar>
      <View layout="row" gap="small">
        <View fill>
          <Words size="small" face="strong" live>
            {lineWords(t, range)}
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
