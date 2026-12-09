import { addSignInMethodProblem } from "@quintal/auth/client";
import {
  isAppleRelayEmail,
  socialProviders,
  type SignInMethod,
  type SocialProvider,
} from "@quintal/auth/contracts";
import { Apple } from "@quintal/ui/shadcn/apple";
import { Button } from "@quintal/ui/web";
import { Google } from "@quintal/ui/shadcn/google";
import {
  useAddSignInMethodLink,
  useRequestPasswordReset,
  useSession,
  useSignInMethods,
} from "@tastik/client";
import { useRouteContext, useSearch } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { appPath } from "../../return-to.ts";
import { Confirm } from "../../ui/confirm.tsx";
import { KeyRoundIcon } from "../../ui/icons.ts";
import { SettingsRow, SettingsSection } from "../../ui/settings.tsx";
import { accountFailure } from "../sign-in/failure.ts";

const names = {
  apple: "signInMethods.apple",
  google: "signInMethods.google",
  password: "signInMethods.password",
} as const satisfies Record<SignInMethod, string>;

const connectLabels = {
  apple: "signInMethods.connectApple",
  google: "signInMethods.connectGoogle",
} as const satisfies Record<SocialProvider, string>;

const inUse = {
  apple: "signInMethods.inUseApple",
  google: "signInMethods.inUseGoogle",
} as const satisfies Record<SocialProvider, string>;

const icons = {
  apple: <Apple aria-hidden fill="currentColor" />,
  google: <Google aria-hidden />,
  password: <KeyRoundIcon aria-hidden />,
} satisfies Record<SignInMethod, ReactNode>;

const accountPath = "/account?section=security";

export function SignInMethods() {
  const { t } = useLanguage();
  const email = useSession().data?.account.email ?? "";
  const methods = useSignInMethods().data;
  const { leave, signInProviders, signInInBrowser } = useRouteContext({ from: "__root__" });
  const addable = signInInBrowser ? [] : signInProviders;
  const returned = useSearch({ strict: false });
  const link = useAddSignInMethodLink();
  const [starting, setStarting] = useState<SocialProvider>();

  if (methods === undefined) return null;

  function problemFor(provider: SocialProvider) {
    if (starting === provider && link.isError) return t(accountFailure(link.error));
    if (returned.adding !== provider) return undefined;
    const code = addSignInMethodProblem(returned.error ?? null);
    if (code === undefined) return undefined;
    return code === "sign_in_method_taken" ? t(inUse[provider]) : t(`signIn.error.${code}`);
  }

  function add(provider: SocialProvider) {
    setStarting(provider);
    link.mutate(
      {
        provider,
        returnTo: appPath(accountPath),
        returnOnFailure: appPath(`${accountPath}&adding=${provider}`),
      },
      { onSuccess: leave },
    );
  }

  return (
    <SettingsSection title={t("signInMethods.title")}>
      {socialProviders.map((provider) => {
        const added = methods.includes(provider);
        if (!added && !addable.includes(provider)) return null;
        const problem = added ? undefined : problemFor(provider);
        let description: ReactNode;
        if (added) description = t("signInMethods.connected");
        else if (problem !== undefined)
          description = (
            <span role="alert" className="text-destructive">
              {problem}
            </span>
          );
        return (
          <SettingsRow
            key={provider}
            icon={icons[provider]}
            title={t(names[provider])}
            description={description}
            action={
              added ? undefined : (
                <Button
                  variant="outline"
                  type="button"
                  aria-label={t(connectLabels[provider])}
                  disabled={link.isPending}
                  loading={link.isPending && starting === provider}
                  onClick={() => add(provider)}
                >
                  {t("signInMethods.connect")}
                </Button>
              )
            }
          />
        );
      })}
      {methods.includes("password") ? (
        <SettingsRow
          icon={icons.password}
          title={t(names.password)}
          description={t("signInMethods.passwordAdded")}
        />
      ) : (
        <CreatePasswordRow icon={icons.password} title={t(names.password)} email={email} />
      )}
    </SettingsSection>
  );
}

export function CreatePasswordRow({
  icon,
  title,
  lead,
  email,
}: {
  icon: ReactNode;
  title: string;
  lead?: string;
  email: string;
}) {
  const { t } = useLanguage();
  const send = useRequestPasswordReset();
  const [asking, setAsking] = useState(false);
  const hidden = isAppleRelayEmail(email);
  let description: ReactNode = lead;
  if (send.isSuccess)
    description = t(hidden ? "signInMethods.passwordSentApple" : "signInMethods.passwordSent", {
      email,
    });
  else if (send.isError)
    description = (
      <span role="alert" className="text-destructive">
        {t(accountFailure(send.error))}
      </span>
    );
  return (
    <>
      <SettingsRow
        icon={icon}
        title={title}
        description={description}
        action={
          send.isSuccess ? undefined : (
            <Button
              variant="outline"
              type="button"
              loading={send.isPending}
              onClick={() => setAsking(true)}
            >
              {t("signInMethods.addPassword")}
            </Button>
          )
        }
      />
      <Confirm
        open={asking}
        onOpenChange={setAsking}
        title={t("signInMethods.passwordConfirm")}
        description={t(
          hidden ? "signInMethods.passwordDetailApple" : "signInMethods.passwordDetail",
          { email },
        )}
        confirm={t("signInMethods.passwordSend")}
        cancel={t("list.cancel")}
        destructive={false}
        onConfirm={() => send.mutateAsync({ email }).catch(() => undefined)}
      />
    </>
  );
}
