import { Text } from "@quintal/ui/mobile";

export function DoseName({ name, strength }: { name: string; strength?: string | null }) {
  return (
    <Text variant="label" lines={2}>
      {name}
      {strength ? <Text variant="quiet">{` ${strength}`}</Text> : null}
    </Text>
  );
}

export function Facts({ facts }: { facts: readonly string[] }) {
  return facts.map((fact, index) => (
    <Text key={`${index}:${fact}`} variant="quiet">
      {fact}
    </Text>
  ));
}
