import {
  doubtfulClaim,
  sampleClaims,
  sampleCode,
  sampleReviewWords,
  type SampleReviewProps,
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

export function SampleReview({ marks, proof, onOpen, children }: SampleReviewProps) {
  const { t } = useLanguage();
  const { title, claims } = sampleReviewWords(t);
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
        {sampleClaims.map((claim) => {
          const words = (
            <>
              <Enter key={marks[claim]} from="small" duration={300}>
                <StatusMark mark={marks[claim]} size={20} />
              </Enter>
              <View className="flex-1 py-2">
                <Text>{claims[claim]}</Text>
              </View>
            </>
          );
          return (
            <Fragment key={claim}>
              {claim === doubtfulClaim && onOpen ? (
                <FoldRow label={claims[claim]} open={proof === "shown"} onPress={onOpen}>
                  {words}
                </FoldRow>
              ) : (
                <Row>{words}</Row>
              )}
              {claim === doubtfulClaim && proof !== "closed" ? (
                <Proof key={proof} proven={marks[claim] === "proven"} waiting={proof === "waiting"}>
                  {children}
                </Proof>
              ) : null}
            </Fragment>
          );
        })}
      </Rows>
    </ScenePanel>
  );
}

function Proof({
  proven,
  waiting,
  children,
}: {
  proven: boolean;
  waiting: boolean;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const { code, tokens } = proven ? sampleCode.fixed : sampleCode.wrong;
  const proof = (
    <View className={`gap-3 border-b border-border p-3 ${waiting ? "opacity-0" : ""}`}>
      <StatusText tone={proven ? "celadon" : "amber"}>
        {t(proven ? "onboarding.sample.proven" : "onboarding.sample.doubt")}
      </StatusText>
      <CodePeek code={code} tokens={tokens} cited={proven ? "celadon" : "amber"} />
      {children}
    </View>
  );
  return waiting ? proof : <Enter from="above">{proof}</Enter>;
}
