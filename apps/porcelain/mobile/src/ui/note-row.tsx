import { Icon, type IconName, Row, Text } from "@quintal/ui/mobile";
import { View } from "react-native";
import { StatusText } from "./status-text.tsx";

export interface NoteWords {
  readonly about?: string | undefined;
  readonly words: string;
  readonly state: string;
  readonly icon: IconName;
  readonly tone?: "amber" | "celadon";
}

export const noteLabel = ({ about, words, state }: NoteWords) =>
  [about, words, state].filter(Boolean).join(", ");

export function NoteLine({ about, words, state, icon, tone }: NoteWords) {
  return (
    <>
      <Icon name={icon} size={18} tone={tone ?? "quiet"} />
      <View className="flex-1">
        {about ? (
          <Text variant="quiet" lines={1}>
            {about}
          </Text>
        ) : null}
        <Text lines={1}>{words}</Text>
        {!state ? null : tone ? (
          <StatusText tone={tone} lines={1}>
            {state}
          </StatusText>
        ) : (
          <Text variant="quiet" lines={1}>
            {state}
          </Text>
        )}
      </View>
      <Icon name="next" size={18} tone="quiet" />
    </>
  );
}

export function NoteRow({ onPress, ...note }: NoteWords & { onPress: () => void }) {
  return (
    <Row label={noteLabel(note)} onPress={onPress}>
      <NoteLine {...note} />
    </Row>
  );
}
