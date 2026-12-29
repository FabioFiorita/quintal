import { Icon, type IconName, Row, Text } from "@quintal/ui/mobile";
import { View } from "react-native";
import { StatusText } from "./status-text.tsx";

export interface NoteWords {
  readonly words: string;
  readonly state: string;
  readonly icon: IconName;
  readonly tone?: "amber" | "celadon";
}

const colors = { amber: "accent-amber-ink", celadon: "accent-celadon-ink" } as const;

export const noteLabel = ({ words, state }: NoteWords) => [words, state].filter(Boolean).join(", ");

export function NoteLine({ words, state, icon, tone }: NoteWords) {
  return (
    <>
      <Icon name={icon} size={18} tone="quiet" color={tone && colors[tone]} />
      <View className="flex-1">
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
