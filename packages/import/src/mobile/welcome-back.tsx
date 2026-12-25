import {
  ActionScreen,
  Icon,
  IconButton,
  MainAction,
  Rise,
  SecondaryAction,
  StepBar,
  StepRow,
  Text,
  type IconName,
} from "@quintal/ui/mobile";
import { useRouter } from "expo-router";
import { useState, type ComponentType, type ReactNode } from "react";
import { Keyboard, View } from "react-native";
import { Counts } from "./import-screen.tsx";
import { useImportLanguage } from "./language.ts";
import type { ImportCount, LaterWords } from "./old-app.ts";

export type WelcomeBackAccountMode = "signUp" | "signIn";

export interface WelcomeBackProps {
  scene: ReactNode;
  /** Beside the three things that are new, in the order of the app's words. */
  newIcons: readonly [IconName, IconName, IconName];
  Account: ComponentType<{
    mode: WelcomeBackAccountMode;
    onModeChange: (mode: WelcomeBackAccountMode) => void;
  }>;
}

type Step = 0 | 1 | 2;
const stepCount = 3;

export function WelcomeBackFlow({
  counts,
  later,
  scene,
  newIcons,
  Account,
}: WelcomeBackProps & {
  counts: readonly ImportCount[];
  later: LaterWords | undefined;
}) {
  const { t } = useImportLanguage();
  const router = useRouter();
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
          <IconButton
            icon="back"
            label={t("onboarding.back")}
            onPress={() => goTo(step === 2 ? 1 : 0)}
          />
        }
      >
        <StepBar
          position={step}
          count={stepCount}
          label={t("onboarding.position", { position: `${step + 1}`, total: `${stepCount}` })}
        />
      </StepRow>
    );

  if (step === 0) {
    return (
      <ActionScreen scrollKey={step}>
        <View key={step} className="gap-5">
          <Rise order={0}>{scene}</Rise>
          <Rise order={1}>
            <View className="gap-2">
              <Text variant="title">{t("welcomeBack.title")}</Text>
              <Text variant="quiet">{later?.welcomeLead ?? t("welcomeBack.lead")}</Text>
            </View>
          </Rise>
          <Rise order={2}>
            <View className="gap-3">
              <Counts counts={counts} />
              <ProNotice note={t("welcomeBack.proNote")} />
              <FounderNote />
            </View>
          </Rise>
        </View>
        <MainAction label={t("welcomeBack.continue")} onPress={() => goTo(1)} />
        <SecondaryAction
          label={t("onboarding.signIn")}
          onPress={() => router.navigate("/sign-in")}
        />
      </ActionScreen>
    );
  }

  if (step === 1) {
    return (
      <ActionScreen scrollKey={step} header={header}>
        <View key={step} className="gap-5">
          <Rise order={0}>
            <View className="gap-2">
              <Text variant="title">{t("welcomeBack.whatsNewTitle")}</Text>
              <Text variant="quiet">{t("welcomeBack.whatsNewLead")}</Text>
            </View>
          </Rise>
          <Rise order={1}>
            <WhatIsNew icons={newIcons} />
          </Rise>
        </View>
        <MainAction label={t("welcomeBack.createAccount")} onPress={() => goTo(2)} />
      </ActionScreen>
    );
  }

  const heading =
    accountMode === "signIn" ? t("welcomeBack.accountSignInTitle") : t("welcomeBack.accountTitle");
  return (
    <ActionScreen scrollKey={step} header={header}>
      <View key={step} className="gap-5">
        <Rise order={0}>
          <View className="gap-2">
            <Text variant="title">{heading}</Text>
            <Text variant="quiet">{later?.accountLead ?? t("welcomeBack.accountLead")}</Text>
          </View>
        </Rise>
        <Rise order={1}>
          <Account mode={accountMode} onModeChange={setAccountMode} />
        </Rise>
      </View>
    </ActionScreen>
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

function FounderNote() {
  const { t } = useImportLanguage();
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <Text variant="section">{t("welcomeBack.noteHeading")}</Text>
      <Text>{t("welcomeBack.noteOrigin")}</Text>
      <Text>{t("welcomeBack.noteRebuild")}</Text>
      <Text variant="label">{t("welcomeBack.signature")}</Text>
    </View>
  );
}

function WhatIsNew({ icons: [first, second, third] }: { icons: WelcomeBackProps["newIcons"] }) {
  const { t } = useImportLanguage();
  const items = [
    { icon: first, title: t("welcomeBack.new1Title"), detail: t("welcomeBack.new1Detail") },
    { icon: second, title: t("welcomeBack.new2Title"), detail: t("welcomeBack.new2Detail") },
    { icon: third, title: t("welcomeBack.new3Title"), detail: t("welcomeBack.new3Detail") },
  ];
  return (
    <View className="gap-3">
      {items.map((item) => (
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
