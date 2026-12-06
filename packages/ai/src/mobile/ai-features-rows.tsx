import { Row, Rows, SwitchRow } from "@quintal/ui/mobile";
import { View } from "react-native";
import type { AiChoiceOnDevice } from "../client/choice.ts";
import { useAiChoice } from "../client/use-ai-choice.ts";

export function AiFeaturesRows({ choice, label }: { choice: AiChoiceOnDevice; label: string }) {
  const current = useAiChoice(choice);
  if (current === undefined) return null;
  return (
    <Rows>
      <Row>
        <View className="flex-1">
          <SwitchRow
            label={label}
            value={current.enabled}
            onChange={(enabled) => void choice.setEnabled(enabled)}
          />
        </View>
      </Row>
    </Rows>
  );
}
