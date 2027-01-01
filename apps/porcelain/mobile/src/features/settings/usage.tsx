import { View } from "react-native";
import { usage, useSharesUsage } from "../../kept.ts";
import { FormScreen, Row, Rows, SwitchRow, useLanguage } from "../../ui/index.ts";
import { Note } from "./titled.tsx";

export function UsageScreen() {
  const { t } = useLanguage();
  return (
    <FormScreen>
      <Rows>
        <Row>
          <View className="flex-1">
            <SwitchRow
              label={t("settings.usage")}
              value={useSharesUsage()}
              onChange={(on) => void usage.save(on)}
            />
          </View>
        </Row>
      </Rows>
      <Note text={t("settings.usage.body")} />
      <Note text={t("settings.look.body")} />
    </FormScreen>
  );
}
