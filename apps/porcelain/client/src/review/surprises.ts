import { type Surprise, surpriseKinds } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";

export const surprisesByKind = (t: Translate, surprises: readonly Surprise[]) =>
  surpriseKinds
    .map((kind) => ({
      kind,
      title: t(`surprises.${kind}`),
      lines: surprises.filter((line) => line.kind === kind),
    }))
    .filter(({ lines }) => lines.length > 0);
