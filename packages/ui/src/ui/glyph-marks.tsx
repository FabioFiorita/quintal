import type { ComponentType } from "react";

export function glyphMarks<Glyph>(Mark: ComponentType<{ glyph: Glyph; picked: boolean }>) {
  return <Name extends string>(glyphs: Readonly<Record<Name, Glyph>>) =>
    function GlyphMark({ glyph, picked }: { glyph: Name; picked: boolean }) {
      return <Mark glyph={glyphs[glyph]} picked={picked} />;
    };
}
