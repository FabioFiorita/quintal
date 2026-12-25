import { productErrors } from "@quintal/api/client";
import type { Locale } from "@quintal/i18n/locales";
import type { AccountFailures, AccountProduct } from "../client/account.ts";
import type { ScreenProduct } from "../client/screen-product.ts";
import { accountWording } from "../locales/index.ts";
import type { WebAccountScreenKey } from "../web/wording.ts";
import { screenWording } from "@quintal/ui/wording";

export type ExampleLocale = Locale;

const shared = accountWording("Example");

export const exampleWording = {
  en: {
    ...screenWording.en,
    ...shared.en,
    "app.title": "Example",
    "deleteAccount.detail": "Example deletes {{email}}. This can't be undone.",
    "deleteAccount.finalDetail":
      "Everything in {{email}} will be gone. Example can't bring it back.",
    "devices.signOutOneDetail": "Your things stay in your account.",
    "devices.signOutOthersDetail": "This device stays signed in.",
    "error.notSignedIn": "Sign in again.",
    "help.shareMessage": "Example keeps your things: {{url}}",
    "help.systemSettings": "Device settings",
    "offline.needsConnection": "This change needs a connection.",
    "signInMethods.inUseApple":
      "This Apple account already has its own Example account. To use it here, sign in with Apple, delete that account in Settings, then come back and add it.",
    "signInMethods.inUseGoogle":
      "This Google account already has its own Example account. To use it here, sign in with Google, delete that account in Settings, then come back and add it.",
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
    "app.title": "Example",
    "deleteAccount.detail": "O Example exclui {{email}}. Não dá para desfazer.",
    "deleteAccount.finalDetail": "Tudo em {{email}} vai sumir. O Example não consegue recuperar.",
    "devices.signOutOneDetail": "Suas coisas continuam na sua conta.",
    "devices.signOutOthersDetail": "Este aparelho continua conectado.",
    "error.notSignedIn": "Entre de novo.",
    "help.shareMessage": "O Example guarda suas coisas: {{url}}",
    "help.systemSettings": "Ajustes do aparelho",
    "offline.needsConnection": "Esta mudança precisa de conexão.",
    "signInMethods.inUseApple":
      "Esta conta Apple já tem sua própria conta no Example. Para usá-la aqui, entre com a Apple, apague aquela conta em Ajustes e depois volte para adicioná-la.",
    "signInMethods.inUseGoogle":
      "Esta conta do Google já tem sua própria conta no Example. Para usá-la aqui, entre com o Google, apague aquela conta em Ajustes e depois volte para adicioná-la.",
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

const somethingWentWrong: Record<Locale, string> = {
  en: "Something went wrong. Try again.",
  "pt-BR": "Algo deu errado. Tente de novo.",
};

const { ApiError, ContractError, refusal } =
  productErrors<Parameters<AccountFailures["refused"]>[1]>("Example");

export const exampleAccount: AccountProduct & { origin: string } = {
  name: "Example",
  origin: "http://example.local",
  resetPasswordPath: "/reset-password",
  afterVerificationPath: "/",
  failures: {
    refused: (status, body) => new ApiError(status, body),
    malformed: (status, cause) => new ContractError(status, cause),
  },
};

export function exampleProduct(locale: ExampleLocale): ScreenProduct<WebAccountScreenKey> {
  return {
    translate: (key, values) =>
      exampleWording[locale][key].replace(
        /{{(\w+)}}/g,
        (match, name: string) => values[name as keyof typeof values] ?? match,
      ),
    problem: (error) => {
      const words: Partial<Record<string, string>> = exampleWording[locale];
      return words[`signIn.error.${refusal(error)?.error}`] ?? somethingWentWrong[locale];
    },
  };
}
