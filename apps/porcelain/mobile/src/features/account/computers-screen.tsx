import { accountFailureWord, linkComputerCommand, useComputers } from "@porcelain/client/account";
import type { Computer } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import {
  ActionScreen,
  Logo,
  MainAction,
  NotLoaded,
  QuotedCode,
  Text,
  useWhenReady,
} from "../../ui/index.ts";
import { Computers, useOpenComputer, useOpeningProblem } from "./computers.tsx";
import { SignOut } from "./signed-in.tsx";

export function ComputersScreen() {
  const { t } = useLanguage();
  const computers = useComputers();
  if (!computers.data) {
    return (
      <NotLoaded
        loads={[computers]}
        label={t("phone.loading")}
        notSaved={t("error.title")}
        problem={(error) => t(accountFailureWord(error))}
      />
    );
  }
  const [first, ...more] = computers.data;
  if (!first) return <NoComputer />;
  if (more.length === 0) return <OnlyComputer computer={first} />;
  return (
    <Page title={t("account.computers")}>
      <Computers computers={computers.data} />
    </Page>
  );
}

function Page({
  title,
  body,
  onRetry,
  children,
}: {
  title: string;
  body?: string;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <ActionScreen>
      <View className="gap-2">
        <Logo />
        <Text variant="title">{title}</Text>
        {body === undefined ? null : <Text variant="quiet">{body}</Text>}
      </View>
      {children}
      <SignOut />
      {onRetry ? <MainAction label={t("app.retry")} onPress={onRetry} /> : null}
    </ActionScreen>
  );
}

function NoComputer() {
  const { t } = useLanguage();
  return (
    <Page title={t("account.computers.empty")} body={t("account.computers.how")}>
      <QuotedCode code={linkComputerCommand} />
      <Text variant="quiet">{t("pair.run.where")}</Text>
    </Page>
  );
}

function OnlyComputer({ computer: { id, name, online } }: { computer: Computer }) {
  const { t } = useLanguage();
  const { mutate, error } = useOpenComputer();
  const problem = useOpeningProblem(error);
  useWhenReady(online ? id : undefined, (computerId) => mutate(computerId));
  if (!online) {
    return <Page title={t("account.waiting.title", { name })} body={t("account.waiting.body")} />;
  }
  if (problem) return <Page title={name} body={problem} onRetry={() => mutate(id)} />;
  return <Page title={t("account.opening", { name })} />;
}
