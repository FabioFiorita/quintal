import {
  ActionScreen,
  Icon,
  IconButton,
  InfoRow,
  MainAction,
  Rise,
  Rows,
  SecondaryAction,
  StepBar,
  StepRow,
  Text,
  type IconName,
} from "@quintal/ui/mobile";
import { useState, type ComponentType, type ReactNode } from "react";
import { Keyboard, View } from "react-native";
import type { ImportCount } from "./import-screen.tsx";

export type WelcomeBackAccountMode = "signUp" | "signIn";

export interface WelcomeBackHighlight {
  readonly icon: IconName;
  readonly title: string;
  readonly detail: string;
}

export interface WelcomeBackWords {
  readonly title: string;
  readonly lead: string;
  readonly proNote?: string;
  readonly noteHeading: string;
  readonly noteParagraphs: readonly string[];
  readonly signature: string;
  readonly continue: string;
  readonly signIn: string;
  readonly whatsNewTitle: string;
  readonly whatsNewLead: string;
  readonly highlights: readonly WelcomeBackHighlight[];
  readonly createAccount: string;
  readonly accountTitle: string;
  readonly accountSignInTitle: string;
  readonly accountLead: string;
  readonly back: string;
  readonly position: (position: number, total: number) => string;
}

type Step = 0 | 1 | 2;
const stepCount = 3;

function SummaryCard({ summary }: { summary: readonly ImportCount[] }) {
  if (summary.length === 0) return null;
  return (
    <Rows>
      {summary.map(({ label, value }) => (
        <InfoRow key={label} label={label} value={value} />
      ))}
    </Rows>
  );
}

function ProNotice({ note }: { note: string }) {
  return (
    <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-4">
      <View className="size-8 items-center justify-center rounded-full bg-selected/15">
        <Icon name="check" size={16} bold tone="brand" />
      </View>
      <View className="min-w-0 flex-1">
        <Text variant="quiet">{note}</Text>
      </View>
    </View>
  );
}

function FounderNote({
  heading,
  paragraphs,
  signature,
}: {
  heading: string;
  paragraphs: readonly string[];
  signature: string;
}) {
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <Text variant="section">{heading}</Text>
      {paragraphs.map((paragraph) => (
        <Text key={paragraph}>{paragraph}</Text>
      ))}
      <Text variant="label">{signature}</Text>
    </View>
  );
}

function Highlights({ highlights }: { highlights: readonly WelcomeBackHighlight[] }) {
  return (
    <View className="gap-3">
      {highlights.map((item) => (
        <View
          key={item.title}
          className="flex-row items-start gap-3 rounded-2xl border border-border bg-card p-4"
        >
          <View className="size-10 items-center justify-center rounded-full bg-selected/15">
            <Icon name={item.icon} size={20} tone="brand" />
          </View>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="label">{item.title}</Text>
            <Text variant="quiet">{item.detail}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function WelcomeBackFlow({
  words,
  summary = [],
  scene,
  Account,
  onSignIn,
}: {
  words: WelcomeBackWords;
  summary?: readonly ImportCount[];
  scene?: ReactNode;
  Account: ComponentType<{
    mode: WelcomeBackAccountMode;
    onModeChange: (mode: WelcomeBackAccountMode) => void;
  }>;
  onSignIn: () => void;
}) {
  const [step, setStep] = useState<Step>(0);
  const [accountMode, setAccountMode] = useState<WelcomeBackAccountMode>("signUp");

  function goTo(next: Step) {
    Keyboard.dismiss();
    setStep(next);
  }

  const header =
    step === 0 ? undefined : (
      <StepRow
        left={
          <IconButton icon="back" label={words.back} onPress={() => goTo(step === 2 ? 1 : 0)} />
        }
      >
        <StepBar position={step} count={stepCount} label={words.position(step + 1, stepCount)} />
      </StepRow>
    );

  if (step === 0) {
    return (
      <ActionScreen scrollKey={step}>
        <View key={step} className="gap-5">
          {scene ? <Rise order={0}>{scene}</Rise> : null}
          <Rise order={1}>
            <View className="gap-2">
              <Text variant="title">{words.title}</Text>
              <Text variant="quiet">{words.lead}</Text>
            </View>
          </Rise>
          <Rise order={2}>
            <View className="gap-3">
              <SummaryCard summary={summary} />
              {words.proNote ? <ProNotice note={words.proNote} /> : null}
              <FounderNote
                heading={words.noteHeading}
                paragraphs={words.noteParagraphs}
                signature={words.signature}
              />
            </View>
          </Rise>
        </View>
        <MainAction label={words.continue} onPress={() => goTo(1)} />
        <SecondaryAction label={words.signIn} onPress={onSignIn} />
      </ActionScreen>
    );
  }

  if (step === 1) {
    return (
      <ActionScreen scrollKey={step} header={header}>
        <View key={step} className="gap-5">
          <Rise order={0}>
            <View className="gap-2">
              <Text variant="title">{words.whatsNewTitle}</Text>
              <Text variant="quiet">{words.whatsNewLead}</Text>
            </View>
          </Rise>
          <Rise order={1}>
            <Highlights highlights={words.highlights} />
          </Rise>
        </View>
        <MainAction label={words.createAccount} onPress={() => goTo(2)} />
      </ActionScreen>
    );
  }

  const heading = accountMode === "signIn" ? words.accountSignInTitle : words.accountTitle;
  return (
    <ActionScreen scrollKey={step} header={header}>
      <View key={step} className="gap-5">
        <Rise order={0}>
          <View className="gap-2">
            <Text variant="title">{heading}</Text>
            <Text variant="quiet">{words.accountLead}</Text>
          </View>
        </Rise>
        <Rise order={1}>
          <Account mode={accountMode} onModeChange={setAccountMode} />
        </Rise>
      </View>
    </ActionScreen>
  );
}
