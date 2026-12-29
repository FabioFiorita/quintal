import { type Since, sinceWords } from "@porcelain/client";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Choice, Strip } from "../../ui/index.ts";
import { useForgetLines } from "../comments/chosen-lines.tsx";

export function SinceChoice({ from, look, onLook }: Since) {
  const { t } = useLanguage();
  const forget = useForgetLines();
  return (
    <Strip>
      <View className="flex-1">
        <Choice
          fill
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
