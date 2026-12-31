import type { ComponentType } from "react";
import { View } from "react-native";
import { glyphMarks } from "../ui/glyph-marks.tsx";

type ChoiceGlyph = ComponentType<{
  size?: number;
  strokeWidth?: number;
  colorClassName?: string;
}>;

function ChoiceMark({ glyph: Glyph, picked }: { glyph: ChoiceGlyph; picked: boolean }) {
  return (
    <View
      className={`size-11 items-center justify-center rounded-full ${picked ? "bg-selected/15" : "bg-muted"}`}
    >
      <Glyph
        size={22}
        strokeWidth={2}
        colorClassName={picked ? "accent-selected" : "accent-muted-foreground"}
      />
    </View>
  );
}

export const choiceMarks = glyphMarks(ChoiceMark);
