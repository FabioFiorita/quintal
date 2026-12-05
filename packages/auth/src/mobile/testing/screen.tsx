import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClient, QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { AccountFailureCode, AccountProduct } from "../../client/account.ts";
import { localAccount, type LocalAccountOptions } from "../../client/adapters/local.ts";
import {
  confirmTwoFactorMutationOptions,
  deleteAccountMutationOptions,
  requestPasswordResetMutationOptions,
  resendVerificationMutationOptions,
  sessionQueryOptions,
  setUpTwoFactorMutationOptions,
  signInMutationOptions,
  signInWithIdTokenMutationOptions,
  signOutEverywhereMutationOptions,
  signOutMutationOptions,
  signUpMutationOptions,
  turnOffTwoFactorMutationOptions,
  verifyTwoFactorMutationOptions,
} from "../../client/index.ts";
import { AccountScreen, type AccountScreenProps } from "../account.tsx";
import { SignInScreen, type SignInScreenProps, type SocialSignIn } from "../sign-in.tsx";
import type { AccountScreenKey, AccountScreenProduct } from "../wording.ts";

type Locale = "en" | "pt-BR";

const wording: Record<Locale, Record<AccountScreenKey, string>> = {
  en: {
    "account.cancel": "Cancel",
    "account.resend": "Send the link again",
    "account.resent": "A new link is on its way.",
    "account.signedInAs": "Signed in as",
    "account.signOut": "Sign out",
    "account.unverified": "Confirm your email with the link Example sent you.",
    "account.verified": "Your email is confirmed.",
    "deleteAccount.action": "Delete account",
    "deleteAccount.confirm": "Delete your account?",
    "deleteAccount.detail": "Example deletes {{email}}. This can't be undone.",
    "forgot.back": "Back to sign in",
    "forgot.lead": "Example emails you a link to set a new password.",
    "forgot.sent": "If {{email}} has an Example account, a link is on its way.",
    "forgot.submit": "Email me a link",
    "forgot.title": "Reset your password",
    "signIn.email": "Email",
    "signIn.emailPlaceholder": "you@example.com",
    "signIn.error.invalid_email": "That email address doesn't look right.",
    "signIn.error.invalid_password": "Use at least 8 characters for the password.",
    "signIn.forgot": "Forgot password?",
    "signIn.password": "Password",
    "signIn.submit": "Sign in",
    "signIn.title": "Sign in",
    "signIn.toSignUp": "New to Example? Create an account",
    "signIn.withApple": "Continue with Apple",
    "signIn.withGoogle": "Continue with Google",
    "signOut.confirm": "Sign out of {{email}}?",
    "signOut.detail": "Your things stay in your account.",
    "signOutEverywhere.action": "Sign out everywhere",
    "signOutEverywhere.confirm": "Sign out on every device?",
    "signOutEverywhere.detail": "Example signs {{email}} out here and on every other device.",
    "signUp.lead": "Use an email you can read.",
    "signUp.passwordHint": "At least 8 characters.",
    "signUp.submit": "Create account",
    "signUp.title": "Create your account",
    "signUp.toSignIn": "Already have an account? Sign in",
    "twoStep.add": "Add Example to your authenticator app, then enter the code it shows.",
    "twoStep.backupLead": "Each one works once if you lose your phone.",
    "twoStep.backupTitle": "Save your backup codes",
    "twoStep.code": "Code",
    "twoStep.codeLead": "Enter the code from your authenticator app, or a backup code.",
    "twoStep.confirm": "Turn on",
    "twoStep.continue": "Continue",
    "twoStep.done": "Done",
    "twoStep.key": "Or type this key: {{key}}",
    "twoStep.off": "It's off.",
    "twoStep.on": "It's on.",
    "twoStep.openApp": "Open in authenticator app",
    "twoStep.password": "Your password",
    "twoStep.passwordLead": "Enter your password to change two-step sign-in.",
    "twoStep.title": "Two-step sign-in",
    "twoStep.turnOff": "Turn off two-step sign-in",
    "twoStep.turnOn": "Turn on two-step sign-in",
  },
  "pt-BR": {
    "account.cancel": "Cancelar",
    "account.resend": "Enviar o link de novo",
    "account.resent": "Um novo link está a caminho.",
    "account.signedInAs": "Conectado como",
    "account.signOut": "Sair",
    "account.unverified": "Confirme seu e-mail com o link que o Example enviou.",
    "account.verified": "Seu e-mail está confirmado.",
    "deleteAccount.action": "Excluir conta",
    "deleteAccount.confirm": "Excluir sua conta?",
    "deleteAccount.detail": "O Example exclui {{email}}. Não dá para desfazer.",
    "forgot.back": "Voltar para entrar",
    "forgot.lead": "O Example envia um link para você criar uma nova senha.",
    "forgot.sent": "Se {{email}} tiver uma conta no Example, um link está a caminho.",
    "forgot.submit": "Me envie um link",
    "forgot.title": "Redefinir sua senha",
    "signIn.email": "E-mail",
    "signIn.emailPlaceholder": "voce@exemplo.com",
    "signIn.error.invalid_email": "Esse endereço de e-mail não parece certo.",
    "signIn.error.invalid_password": "Use pelo menos 8 caracteres na senha.",
    "signIn.forgot": "Esqueceu a senha?",
    "signIn.password": "Senha",
    "signIn.submit": "Entrar",
    "signIn.title": "Entrar",
    "signIn.toSignUp": "Novo no Example? Crie uma conta",
    "signIn.withApple": "Continuar com a Apple",
    "signIn.withGoogle": "Continuar com o Google",
    "signOut.confirm": "Sair de {{email}}?",
    "signOut.detail": "Suas coisas continuam na sua conta.",
    "signOutEverywhere.action": "Sair de todos os aparelhos",
    "signOutEverywhere.confirm": "Sair em todos os aparelhos?",
    "signOutEverywhere.detail":
      "O Example desconecta {{email}} aqui e em todos os outros aparelhos.",
    "signUp.lead": "Use um e-mail que você consegue ler.",
    "signUp.passwordHint": "Pelo menos 8 caracteres.",
    "signUp.submit": "Criar conta",
    "signUp.title": "Crie sua conta",
    "signUp.toSignIn": "Já tem uma conta? Entre",
    "twoStep.add": "Adicione o Example ao seu app autenticador e digite o código que ele mostrar.",
    "twoStep.backupLead": "Cada um funciona uma vez se você perder o celular.",
    "twoStep.backupTitle": "Guarde seus códigos reserva",
    "twoStep.code": "Código",
    "twoStep.codeLead": "Digite o código do seu app autenticador ou um código reserva.",
    "twoStep.confirm": "Ativar",
    "twoStep.continue": "Continuar",
    "twoStep.done": "Pronto",
    "twoStep.key": "Ou digite esta chave: {{key}}",
    "twoStep.off": "Está desativada.",
    "twoStep.on": "Está ativada.",
    "twoStep.openApp": "Abrir no app autenticador",
    "twoStep.password": "Sua senha",
    "twoStep.passwordLead": "Digite sua senha para mudar a verificação em duas etapas.",
    "twoStep.title": "Verificação em duas etapas",
    "twoStep.turnOff": "Desativar a verificação em duas etapas",
    "twoStep.turnOn": "Ativar a verificação em duas etapas",
  },
};

const failures: Record<Locale, Partial<Record<AccountFailureCode, string>> & { other: string }> = {
  en: {
    email_taken: "There's already an account with that email. Sign in instead.",
    invalid_email: "That email address doesn't look right.",
    sign_in_expired: "That took too long. Sign in again.",
    wrong_code: "That code isn't right. Check the app and try again.",
    wrong_email_or_password: "That email and password don't match.",
    wrong_password: "That password isn't right.",
    other: "Something went wrong. Try again.",
  },
  "pt-BR": {
    email_taken: "Já existe uma conta com esse e-mail. Entre nela.",
    invalid_email: "Esse endereço de e-mail não parece certo.",
    sign_in_expired: "Demorou demais. Entre de novo.",
    wrong_code: "Esse código não está certo. Confira o app e tente de novo.",
    wrong_email_or_password: "Esse e-mail e essa senha não combinam.",
    wrong_password: "Essa senha não está certa.",
    other: "Algo deu errado. Tente de novo.",
  },
};

class Refused extends Error {
  readonly code: AccountFailureCode;

  constructor(status: number, code: AccountFailureCode) {
    super(`Refused with HTTP ${status}: ${code}`);
    this.code = code;
  }
}

const exampleAccount: AccountProduct & { origin: string } = {
  name: "Example",
  origin: "http://example.local",
  resetPasswordPath: "/reset-password",
  afterVerificationPath: "/",
  failures: {
    refused: (status, code) => new Refused(status, code),
    malformed: (status, cause) => new Error(`Malformed HTTP ${status}`, { cause }),
  },
};

const scope = { prefix: "example" };

function exampleProduct(locale: Locale): AccountScreenProduct {
  return {
    translate: (key, values) =>
      wording[locale][key].replace(
        /{{(email|key)}}/g,
        (_match, name: "email" | "key") => values[name],
      ),
    failure: (error) => {
      const code = error instanceof Refused ? error.code : undefined;
      return { code, message: (code && failures[locale][code]) ?? failures[locale].other };
    },
  };
}

type LocalClient = ReturnType<typeof localAccount>["methods"];

type SocialProviders = Omit<SocialSignIn, "signIn">;

function ExampleSignIn({
  client,
  locale,
  onSignedIn,
  brand,
  social,
}: {
  client: LocalClient;
  locale: Locale;
  onSignedIn: () => void;
  brand?: SignInScreenProps["brand"];
  social?: SocialProviders;
}) {
  const socialSignIn = useMutation(signInWithIdTokenMutationOptions(client, scope));
  return (
    <SignInScreen
      product={exampleProduct(locale)}
      signIn={useMutation(signInMutationOptions(client, scope))}
      signUp={useMutation(signUpMutationOptions(client, scope))}
      requestPasswordReset={useMutation(requestPasswordResetMutationOptions(client))}
      verifyTwoFactor={useMutation(verifyTwoFactorMutationOptions(client, scope))}
      onSignedIn={onSignedIn}
      brand={brand}
      social={social && { ...social, signIn: socialSignIn }}
    />
  );
}

function ExampleAccount({
  client,
  locale,
  ...slots
}: { client: LocalClient; locale: Locale } & Pick<
  AccountScreenProps,
  "section" | "deleteNotice" | "deleteAlternative"
>) {
  return (
    <AccountScreen
      product={exampleProduct(locale)}
      session={useQuery(sessionQueryOptions(client, scope)).data}
      resendVerification={useMutation(resendVerificationMutationOptions(client))}
      signOut={useMutation(signOutMutationOptions(client, scope))}
      signOutEverywhere={useMutation(signOutEverywhereMutationOptions(client, scope))}
      deleteAccount={useMutation(deleteAccountMutationOptions(client, scope))}
      setUpTwoFactor={useMutation(setUpTwoFactorMutationOptions(client))}
      confirmTwoFactor={useMutation(confirmTwoFactorMutationOptions(client, scope))}
      turnOffTwoFactor={useMutation(turnOffTwoFactorMutationOptions(client, scope))}
      {...slots}
    />
  );
}

interface ShowOptions extends Omit<LocalAccountOptions, "signedIn"> {
  locale?: Locale;
  before?: (client: LocalClient) => Promise<void>;
}

export function useAccountTestScreen() {
  const { render } = useScreenRoot();

  async function start({ locale, before, ...options }: ShowOptions, signedOut: boolean) {
    const account = localAccount({ ...options, signedIn: true }, exampleAccount, async () => {});
    await before?.(account.methods);
    if (signedOut) await account.methods.signOut();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const show = (screen: ReactNode) =>
      render(<QueryClientProvider client={queryClient}>{screen}</QueryClientProvider>);
    return { account, client: account.methods, locale: locale ?? "en", show };
  }

  async function showSignIn(
    options: ShowOptions & { brand?: SignInScreenProps["brand"]; social?: SocialProviders } = {},
  ) {
    const { brand, social, ...rest } = options;
    const { client, locale, show } = await start(rest, true);
    const signedIn: string[] = [];
    show(
      <ExampleSignIn
        client={client}
        locale={locale}
        onSignedIn={() => signedIn.push("signed_in")}
        brand={brand}
        social={social}
      />,
    );
    return { client, signedIn };
  }

  async function showAccount(
    options: ShowOptions &
      Pick<AccountScreenProps, "section" | "deleteNotice" | "deleteAlternative"> = {},
  ) {
    const { section, deleteNotice, deleteAlternative, ...rest } = options;
    const { account, client, locale, show } = await start(rest, false);
    show(
      <ExampleAccount
        client={client}
        locale={locale}
        section={section}
        deleteNotice={deleteNotice}
        deleteAlternative={deleteAlternative}
      />,
    );
    return { account, client };
  }

  return { showSignIn, showAccount };
}
