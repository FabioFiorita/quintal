import { Row, SwitchRow } from "@quintal/ui/mobile";
import { View } from "react-native";
import type { AiChoiceOnDevice } from "../client/choice.ts";
import { useAiChoice } from "../client/use-ai-choice.ts";

export function AiFeaturesRow({ choice, label }: { choice: AiChoiceOnDevice; label: string }) {
  const current = useAiChoice(choice);
  return (
    <Row>
      <View className="flex-1">
        <SwitchRow
          label={label}
          value={current?.enabled ?? false}
          disabled={current === undefined}
          onChange={(enabled) => void choice.setEnabled(enabled)}
        />
      </View>
    </Row>
  );
}
