import { useAppLanguage } from "@quintal/i18n/language";
import { Row, SwitchRow } from "@quintal/ui/mobile";
import { View } from "react-native";
import type { AiChoiceOnDevice } from "../client/choice.ts";
import { useAiChoice } from "../client/use-ai-choice.ts";
import type { AiWords } from "../locales/index.ts";

export function AiFeaturesRow({ choice }: { choice: AiChoiceOnDevice }) {
  const { t } = useAppLanguage<AiWords>();
  const current = useAiChoice(choice);
  return (
    <Row>
      <View className="flex-1">
        <SwitchRow
          label={t("account.aiFeatures")}
          value={current?.enabled ?? false}
          disabled={current === undefined}
          onChange={(enabled) => void choice.setEnabled(enabled)}
        />
      </View>
    </Row>
  );
}
