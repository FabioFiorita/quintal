import { ScenePanel } from "@quintal/onboarding/mobile";
import { starterListWords, starterLists } from "@tastik/client";
import { View } from "react-native";
import {
  Enter,
  ListMark,
  Row,
  Rows,
  StepCircle,
  Tally,
  Text,
  useBeats,
  useLanguage,
  useLoop,
} from "../../ui/index.ts";

const packing = starterLists.packing;
const beat = 900;
const strokes = packing.items.length;

function PackingRound() {
  const { t } = useLanguage();
  const words = starterListWords(t);
  const beats = useBeats(strokes + 1, beat);
  const ticked = Math.min(beats, strokes);
  return (
    <ScenePanel>
      <View className="min-h-11 flex-row items-center gap-3 px-1">
        <ListMark icon={packing.icon} color={packing.color} size="small" />
        <View className="flex-1">
          <Text variant="label" lines={1}>
            {words.names.packing}
          </Text>
        </View>
        <Tally count={beats} width={48} />
      </View>
      <Rows>
        {packing.items.map((item, index) => {
          const done = index < ticked;
          return (
            <Row key={item}>
              {done ? (
                <Enter from="small" spring>
                  <StepCircle fill="full" label={words.items[item]} />
                </Enter>
              ) : (
                <StepCircle fill="empty" label={words.items[item]} />
              )}
              <View className="flex-1 py-2">
                <Text struck={done} lines={1}>
                  {words.items[item]}
                </Text>
              </View>
            </Row>
          );
        })}
      </Rows>
    </ScenePanel>
  );
}

export function PromiseLoop() {
  const round = useLoop(beat * (strokes + 1) + 2400);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <PackingRound key={round} />
    </View>
  );
}
