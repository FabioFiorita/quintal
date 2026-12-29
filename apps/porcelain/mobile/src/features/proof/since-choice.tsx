import { type Since, sinceWords } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { Segments, Strip, View } from "../../ui/index.ts";
import { useForgetLines } from "../comments/chosen-lines.tsx";

export function SinceChoice({ from, look, onLook }: Since) {
  const { t } = useLanguage();
  const forget = useForgetLines();
  return (
    <Strip look="sunk">
      <View fill>
        <Segments
          tall
          {...sinceWords(t, from)}
          value={look}
          onChange={(next) => {
            forget();
            onLook(next);
          }}
        />
      </View>
    </Strip>
  );
}
