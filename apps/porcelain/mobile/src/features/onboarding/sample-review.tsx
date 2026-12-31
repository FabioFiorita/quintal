import {
  sampleCode,
  sampleReviewWords,
  sampleSteps,
  type SampleReviewProps,
  wrongStep,
} from "@porcelain/client";
import { ScenePanel } from "@quintal/onboarding/mobile";
import { Fragment, type ReactNode } from "react";
import { View } from "react-native";
import {
  CodePeek,
  Enter,
  FoldRow,
  Icon,
  Row,
  Rows,
  StatusMark,
  StatusText,
  Text,
  useLanguage,
} from "../../ui/index.ts";

export function SampleReview({ marks, alert, onOpen, children }: SampleReviewProps) {
  const { t } = useLanguage();
  const { title, steps } = sampleReviewWords(t);
  return (
    <ScenePanel>
      <View className="min-h-8 flex-row items-center gap-2.5 px-1">
        <Icon name="diff" tone="quiet" />
        <View className="flex-1">
          <Text variant="label" lines={1}>
            {title}
          </Text>
        </View>
      </View>
      <Rows>
        {sampleSteps.map((step) => {
          const words = (
            <>
              <Enter key={marks[step]} from="small" duration={300}>
                <StatusMark mark={marks[step]} size={20} />
              </Enter>
              <View className="flex-1 py-2">
                <Text>{steps[step]}</Text>
              </View>
            </>
          );
          return (
            <Fragment key={step}>
              {step === wrongStep && onOpen ? (
                <FoldRow label={steps[step]} open={alert === "shown"} onPress={onOpen}>
                  {words}
                </FoldRow>
              ) : (
                <Row>{words}</Row>
              )}
              {step === wrongStep && alert !== "closed" ? (
                <Alert key={alert} fixed={marks[step] === "right"} waiting={alert === "waiting"}>
                  {children}
                </Alert>
              ) : null}
            </Fragment>
          );
        })}
      </Rows>
    </ScenePanel>
  );
}

function Alert({
  fixed,
  waiting,
  children,
}: {
  fixed: boolean;
  waiting: boolean;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const { code, tokens } = fixed ? sampleCode.fixed : sampleCode.wrong;
  const found = (
    <View className={`gap-3 border-b border-border p-3 ${waiting ? "opacity-0" : ""}`}>
      <StatusText tone={fixed ? "celadon" : "amber"}>
        {t(fixed ? "onboarding.sample.fixed" : "onboarding.sample.alert")}
      </StatusText>
      <CodePeek code={code} tokens={tokens} cited={fixed ? "celadon" : "amber"} />
      {children}
    </View>
  );
  return waiting ? found : <Enter from="above">{found}</Enter>;
}
