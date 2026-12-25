import type { z } from "zod";
import {
  changeNameSchema,
  changePasswordSchema,
  credentialsSchema,
  emailSchema,
  idTokenSignInSchema,
  passwordCheckSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  socialSignInLinkSchema,
  twoFactorCodeSchema,
  type ChangeName,
  type ChangePassword,
  type Credentials,
  type IdTokenSignIn,
  type PasswordCheck,
  type RequestPasswordReset,
  type ResetPassword,
  type SocialSignInLink,
  type TwoFactorCode,
} from "../../contracts/schemas.ts";
import type { AccountFailureCode, AccountFailures } from "../account.ts";

export function accountInput({ refused }: Pick<AccountFailures, "refused">) {
  function checked<Schema extends z.ZodType>(
    schema: Schema,
    input: z.input<Schema>,
    code: AccountFailureCode,
  ): z.output<Schema> {
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw refused(400, { error: code });
    return parsed.data;
  }

  return {
    credentials(input: Credentials) {
      const email = checked(emailSchema, input.email, "invalid_email");
      return checked(credentialsSchema, { ...input, email }, "invalid_password");
    },
    idToken: (input: IdTokenSignIn) => checked(idTokenSignInSchema, input, "sign_in_expired"),
    socialLink: (input: SocialSignInLink) =>
      checked(socialSignInLinkSchema, input, "sign_in_expired"),
    twoFactorCode: (input: TwoFactorCode) =>
      checked(twoFactorCodeSchema, input, "wrong_code").code.replace(/\s/g, ""),
    password: (input: PasswordCheck) =>
      checked(passwordCheckSchema, input, "wrong_password").password,
    resetEmail: (input: RequestPasswordReset) =>
      checked(requestPasswordResetSchema, input, "invalid_email").email,
    newPassword: (input: ResetPassword) =>
      checked(
        resetPasswordSchema,
        input,
        input.token === "" ? "invalid_reset_link" : "invalid_password",
      ),
    passwordChange: (input: ChangePassword) =>
      checked(
        changePasswordSchema,
        input,
        input.currentPassword === "" ? "wrong_password" : "invalid_password",
      ),
    name: (input: ChangeName) => checked(changeNameSchema, input, "invalid_name").name,
  };
}
