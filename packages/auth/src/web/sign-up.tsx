import type { AccountMutation } from "../client/account-mutation.ts";
import type { Credentials, Session } from "../contracts/schemas.ts";
import { useWebAccountLanguage } from "./account-language.ts";
import { CredentialsForm, type SignInStart } from "./credentials-form.tsx";
import type { SocialSignIn } from "./social.tsx";

export interface SignUpFormProps {
  signUp: AccountMutation<Credentials, Session>;
  onSignedIn: () => void;
  social?: SocialSignIn;
  onStart?: (method: SignInStart) => void;
}

export function SignUpForm({ signUp, onSignedIn, social, onStart }: SignUpFormProps) {
  const { t } = useWebAccountLanguage();
  return (
    <CredentialsForm
      title={t("signUp.title")}
      submitLabel={t("signUp.submit")}
      newPassword
      send={signUp}
      onSent={() => onSignedIn()}
      social={social}
      onStart={onStart}
    />
  );
}
