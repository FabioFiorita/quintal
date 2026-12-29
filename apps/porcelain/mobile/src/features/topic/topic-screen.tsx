import { topicTitle, useTopic } from "@porcelain/client";
import { Stack } from "expo-router";
import { View } from "react-native";
import { BelowHeader } from "../../ui/index.ts";
import { SidebarButton } from "../home/with-sidebar.tsx";
import { Loaded } from "../loaded.tsx";
import { Proof } from "../proof/proof.tsx";
import { ReviewPane } from "../review/review-pane.tsx";
import { usePlace } from "./place.ts";

export function TopicScreen() {
  const { topicId, beside } = usePlace();
  const topic = useTopic(topicId);
  return (
    <>
      <Stack.Screen options={{ title: topic.data ? topicTitle(topic.data.topic) : "" }} />
      <SidebarButton />
      <Loaded query={topic}>
        {(detail) =>
          beside ? (
            <BelowHeader>
              <View className="flex-1 flex-row">
                <View className="max-w-md flex-[5] border-r border-border">
                  <ReviewPane detail={detail} />
                </View>
                <View className="flex-[6]">
                  <Proof detail={detail} beside />
                </View>
              </View>
            </BelowHeader>
          ) : (
            <ReviewPane detail={detail} />
          )
        }
      </Loaded>
    </>
  );
}
