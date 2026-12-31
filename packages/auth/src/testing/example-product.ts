import { productErrors } from "@quintal/api/client";
import type { Locale } from "@quintal/i18n/locales";
import type { AccountFailures, AccountProduct } from "../client/account.ts";
import { accountWording } from "../locales/index.ts";
import { screenWording } from "@quintal/ui/wording";

export type ExampleLocale = Locale;

const shared = accountWording("Example");

export const exampleWording = {
  en: {
    ...screenWording.en,
    ...shared.en,
    "account.deleteDetail": "Deletes your account and everything in it for good.",
    "account.everything": "Your account and your things",
    "deleteAccount.detail": "Example deletes {{email}}. This can't be undone.",
    "deleteAccount.finalDetail":
      "Everything in {{email}} will be gone. Example can't bring it back.",
    "devices.signOutOneDetail": "Your things stay in your account.",
    "devices.signOutOthersDetail": "This device stays signed in.",
    "error.notSignedIn": "Sign in again.",
    "help.shareMessage": "Example keeps your things: {{url}}",
    "signOut.detail": "Your things stay in your account.",
    "update.detail": "This version is too old.",
    "forgot.back": "Back to sign in",
    "reset.done": "Your new password is saved. Sign in with it.",
    "signIn.ended": "You were signed out. Sign in again.",
    "signIn.inBrowser": "Continue in your browser.",
    "signIn.inBrowserCancel": "Cancel",
    "signIn.inBrowserFailed": "Signing in didn't finish. Try again.",
    "signUp.title": "Create your account",
  },
  "pt-BR": {
    ...screenWording["pt-BR"],
    ...shared["pt-BR"],
    "account.deleteDetail": "Apaga sua conta e tudo o que está nela para sempre.",
    "account.everything": "Sua conta e suas coisas",
    "deleteAccount.detail": "O Example exclui {{email}}. Não dá para desfazer.",
    "deleteAccount.finalDetail": "Tudo em {{email}} vai sumir. O Example não consegue recuperar.",
    "devices.signOutOneDetail": "Suas coisas continuam na sua conta.",
    "devices.signOutOthersDetail": "Este aparelho continua conectado.",
    "error.notSignedIn": "Entre de novo.",
    "help.shareMessage": "O Example guarda suas coisas: {{url}}",
    "signOut.detail": "Suas coisas continuam na sua conta.",
    "update.detail": "Esta versão é antiga demais.",
    "forgot.back": "Voltar para entrar",
    "reset.done": "Sua nova senha está salva. Entre com ela.",
    "signIn.ended": "Você saiu da conta. Entre de novo.",
    "signIn.inBrowser": "Continue no seu navegador.",
    "signIn.inBrowserCancel": "Cancelar",
    "signIn.inBrowserFailed": "Não deu para entrar. Tente de novo.",
    "signUp.title": "Crie sua conta",
  },
} as const satisfies Record<Locale, Record<string, string>>;

const { ApiError, ContractError } =
  productErrors<Parameters<AccountFailures["refused"]>[1]>("Example");

export const exampleAccount: AccountProduct = {
  name: "Example",
  resetPasswordPath: "/reset-password",
  afterVerificationPath: "/",
  failures: {
    refused: (status, body) => new ApiError(status, body),
    malformed: (status, cause) => new ContractError(status, cause),
  },
};
