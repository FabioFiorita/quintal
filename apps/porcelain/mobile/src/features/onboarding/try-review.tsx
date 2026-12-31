import { useTryReview, type PorcelainOnboarding } from "@porcelain/client";
import type { SceneProps } from "@quintal/onboarding/mobile";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  AppBubble,
  Button,
  Enter,
  FromApp,
  Icon,
  PersonBubble,
  Pulse,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { SampleReview } from "./sample-review.tsx";

export function TryReviewScene({ answers }: SceneProps<PorcelainOnboarding>) {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  const { stage, review, waiting, send } = useTryReview(t, answers);
  return (
    <SampleReview {...review}>
      {stage === "opened" ? (
        <View className="self-start">
          <Button
            kind="secondary"
            size="compact"
            icon="send"
            label={t("onboarding.sample.send")}
            onPress={() => {
              haptics.tap("tick");
              send();
            }}
          />
        </View>
      ) : (
        <>
          <Enter>
            <PersonBubble>{t("onboarding.sample.ask")}</PersonBubble>
          </Enter>
          {stage === "answered" ? (
            <Enter>
              <AppBubble mark={<Icon name="agent" tone="quiet" />}>
                {t("onboarding.sample.answer")}
              </AppBubble>
            </Enter>
          ) : (
            <FromApp
              mark={
                <Pulse>
                  <Icon name="agent" tone="quiet" />
                </Pulse>
              }
            >
              <View accessibilityLiveRegion="polite" className="min-h-12 justify-center">
                <Text variant="quiet">{waiting}</Text>
              </View>
            </FromApp>
          )}
        </>
      )}
    </SampleReview>
  );
}
