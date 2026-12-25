import type { Locale } from "@quintal/i18n/locales";
import type { AccountFailureCode, AccountProduct } from "../client/account.ts";
import type { ScreenProduct } from "../client/screen-product.ts";
import { accountWording } from "../locales/index.ts";
import type { AccountScreenKey } from "../mobile/wording.ts";
import type { WebAccountScreenKey } from "../web/wording.ts";

export type ExampleLocale = Locale;

type ExampleKey = AccountScreenKey | WebAccountScreenKey;

const shared = accountWording("Example");

const wording: Record<Locale, Record<ExampleKey, string>> = {
  en: {
    ...shared.en,
    "deleteAccount.detail": "Example deletes {{email}}. This can't be undone.",
    "deleteAccount.finalDetail":
      "Everything in {{email}} will be gone. Example can't bring it back.",
    "devices.signOutOneDetail": "Your things stay in your account.",
    "devices.signOutOthersDetail": "This device stays signed in.",
    "help.systemSettings": "Device settings",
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
    ...shared["pt-BR"],
    "deleteAccount.detail": "O Example exclui {{email}}. Não dá para desfazer.",
    "deleteAccount.finalDetail": "Tudo em {{email}} vai sumir. O Example não consegue recuperar.",
    "devices.signOutOneDetail": "Suas coisas continuam na sua conta.",
    "devices.signOutOthersDetail": "Este aparelho continua conectado.",
    "help.systemSettings": "Ajustes do aparelho",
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
};

const somethingWentWrong: Record<Locale, string> = {
  en: "Something went wrong. Try again.",
  "pt-BR": "Algo deu errado. Tente de novo.",
};

export class Refused extends Error {
  readonly code: AccountFailureCode;

  constructor(status: number, code: AccountFailureCode) {
    super(`Refused with HTTP ${status}: ${code}`);
    this.code = code;
  }
}

export const exampleAccount: AccountProduct & { origin: string } = {
  name: "Example",
  origin: "http://example.local",
  resetPasswordPath: "/reset-password",
  afterVerificationPath: "/",
  failures: {
    refused: (status, { error }) => new Refused(status, error),
    malformed: (status, cause) => new Error(`Malformed HTTP ${status}`, { cause }),
  },
};

export function exampleProduct<Key extends ExampleKey>(locale: ExampleLocale): ScreenProduct<Key> {
  return {
    translate: (key, values) =>
      wording[locale][key].replace(
        /{{(\w+)}}/g,
        (match, name: string) => values[name as keyof typeof values] ?? match,
      ),
    failure: (error) => {
      const code = error instanceof Refused ? error.code : undefined;
      const key = `signIn.error.${code}`;
      const words: Partial<Record<string, string>> = wording[locale];
      return { code, message: words[key] ?? somethingWentWrong[locale] };
    },
  };
}
