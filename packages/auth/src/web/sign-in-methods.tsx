import { Apple } from "@quintal/ui/shadcn/apple";
import { Google } from "@quintal/ui/shadcn/google";
import { Button, Confirm, SettingsRow, SettingsSection } from "@quintal/ui/web";
import { KeyRoundIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { addSignInMethodProblem } from "../client/adapters/http.ts";
import { addPasswordWords, socialMethodWords } from "../client/sign-in-methods.ts";
import { socialProviders, type SignInMethod, type SocialProvider } from "../contracts/schemas.ts";
import type { AccountResult, AddSocialSignIn } from "./account-app.ts";
import { useWebAccountLanguage } from "./account-language.ts";
import { PasswordRow } from "./change-password.tsx";

const icons = {
  apple: <Apple aria-hidden fill="currentColor" />,
  google: <Google aria-hidden />,
  password: <KeyRoundIcon aria-hidden />,
} satisfies Record<SignInMethod, ReactNode>;

export function SignInMethods({
  email,
  methods,
  addSocial,
  link,
  changePassword,
  addPassword,
}: {
  email: string;
  methods: SignInMethod[] | undefined;
  addSocial: AddSocialSignIn | undefined;
  link: AccountResult<"useAddSignInMethodLink">;
  changePassword: AccountResult<"useChangePassword">;
  addPassword: AccountResult<"useRequestPasswordReset">;
}) {
  const { t, problemText } = useWebAccountLanguage();
  const [starting, setStarting] = useState<SocialProvider>();

  if (methods === undefined) return null;

  function problemFor(provider: SocialProvider) {
    if (starting === provider && link.isError) return problemText(link.error);
    if (addSocial?.refused?.provider !== provider) return undefined;
    const code = addSignInMethodProblem(addSocial.refused.error);
    if (code === undefined) return undefined;
    return code === "sign_in_method_taken"
      ? t(socialMethodWords[provider].inUse)
      : t(`signIn.error.${code}`);
  }

  function add(provider: SocialProvider, { open, returnTo, returnOnFailure }: AddSocialSignIn) {
    setStarting(provider);
    link.mutate(
      { provider, returnTo, returnOnFailure: returnOnFailure(provider) },
      { onSuccess: open },
    );
  }

  return (
    <SettingsSection title={t("signInMethods.title")}>
      {socialProviders.map((provider) => {
        const added = methods.includes(provider);
        if (!added && !addSocial) return null;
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
            title={t(socialMethodWords[provider].name)}
            description={description}
            action={
              added || !addSocial ? undefined : (
                <Button
                  variant="outline"
                  type="button"
                  aria-label={t(socialMethodWords[provider].connect)}
                  disabled={link.isPending}
                  loading={link.isPending && starting === provider}
                  onClick={() => add(provider, addSocial)}
                >
                  {t("signInMethods.connect")}
                </Button>
              )
            }
          />
        );
      })}
      {methods.includes("password") ? (
        <PasswordRow
          icon={icons.password}
          title={t("signInMethods.password")}
          changePassword={changePassword}
        />
      ) : (
        <CreatePasswordRow
          icon={icons.password}
          title={t("signInMethods.password")}
          email={email}
          send={addPassword}
        />
      )}
    </SettingsSection>
  );
}

export function CreatePasswordRow({
  icon,
  title,
  lead,
  email,
  send,
}: {
  icon: ReactNode;
  title: string;
  lead?: string;
  email: string;
  send: AccountResult<"useRequestPasswordReset">;
}) {
  const { t, problemText } = useWebAccountLanguage();
  const [asking, setAsking] = useState(false);
  const words = addPasswordWords(t, email);
  let description: ReactNode = lead;
  if (send.isSuccess) description = words.sent;
  else if (send.isError)
    description = (
      <span role="alert" className="text-destructive">
        {problemText(send.error)}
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
        description={words.detail}
        confirm={t("signInMethods.passwordSend")}
        cancel={t("app.cancel")}
        destructive={false}
        onConfirm={() => send.mutateAsync({ email }).catch(() => undefined)}
      />
    </>
  );
}
