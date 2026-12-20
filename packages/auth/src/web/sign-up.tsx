import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { Credentials, Session } from "../contracts/schemas.ts";
import { CredentialsForm, type SignInStart } from "./credentials-form.tsx";
import type { SocialSignIn } from "./social.tsx";
import type { WebAccountScreenProduct } from "./wording.ts";

export interface SignUpFormProps {
  product: WebAccountScreenProduct;
  signUp: AccountMutation<Credentials, Session>;
  onSignedIn: () => void;
  social?: SocialSignIn;
  onStart?: (method: SignInStart) => void;
}

export function SignUpForm({ product, signUp, onSignedIn, social, onStart }: SignUpFormProps) {
  const t = wordsFor(product);
  return (
    <CredentialsForm
      product={product}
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
