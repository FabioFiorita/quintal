import type { AccountFailureCode, AccountProduct } from "../client/account.ts";
import type { ScreenProduct } from "../client/screen-product.ts";
import type { AccountScreenKey } from "../mobile/wording.ts";
import type { WebAccountScreenKey } from "../web/wording.ts";

export type ExampleLocale = "en" | "pt-BR";

type ExampleKey = AccountScreenKey | WebAccountScreenKey;

const wording: Record<ExampleLocale, Record<ExampleKey, string>> = {
  en: {
    "account.cancel": "Cancel",
    "twoStep.statusOn": "On",
    "twoStep.statusOff": "Off",
    "account.security": "Security",
    "account.signedInAs": "Signed in as",
    "account.signOut": "Sign out",
    "deleteAccount.action": "Delete account",
    "deleteAccount.confirm": "Delete your account?",
    "deleteAccount.finalTitle": "Delete everything for good?",
    "deleteAccount.finalDetail":
      "Everything in {{email}} will be gone. Example can't bring it back.",
    "deleteAccount.finalAction": "Delete for good",
    "deleteAccount.keep": "Keep my account",
    "deleteAccount.detail": "Example deletes {{email}}. This can't be undone.",
    "forgot.back": "Back to sign in",
    "forgot.lead": "Example emails you a link to set a new password.",
    "forgot.sent": "If {{email}} has an Example account, a link is on its way.",
    "forgot.submit": "Email me a link",
    "forgot.title": "Reset your password",
    "reset.done": "Your new password is saved. Sign in with it.",
    "reset.password": "New password",
    "reset.submit": "Save password",
    "reset.title": "Set a new password",
    "signIn.email": "Email",
    "signIn.emailPlaceholder": "you@example.com",
    "signIn.ended": "You were signed out. Sign in again.",
    "signIn.error.invalid_email": "That email address doesn't look right.",
    "signIn.error.invalid_reset_link":
      "This link has expired or was already used. Ask for a new one.",
    "signIn.error.invalid_password": "Use at least 8 characters for the password.",
    "signIn.forgot": "Forgot password?",
    "signIn.inBrowser": "Continue in your browser.",
    "signIn.inBrowserCancel": "Cancel",
    "signIn.inBrowserFailed": "Signing in didn't finish. Try again.",
    "signIn.or": "or",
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
    "signIn.appleUnfinished":
      "Sign in with Apple didn't finish. Check that this device is signed in to an Apple Account in Settings, then try again.",
    "signInMethods.title": "Ways to sign in",
    "signInMethods.apple": "Apple",
    "signInMethods.google": "Google",
    "signInMethods.password": "Password",
    "signInMethods.added": "Added",
    "signInMethods.passwordAdded": "Added",
    "signInMethods.addApple": "Add Apple",
    "signInMethods.addGoogle": "Add Google",
    "signInMethods.addPassword": "Add a password",
    "signInMethods.passwordConfirm": "Add a password?",
    "signInMethods.passwordDetail":
      "We'll email a link to {{email}}. After you choose the password, sign in again on each of your devices.",
    "signInMethods.passwordSend": "Send the link",
    "signInMethods.passwordSent": "We sent the link to {{email}}.",
    "signInMethods.passwordDetailApple":
      "We'll email a link to the address you use with Apple. After you choose the password, sign in again on each of your devices.",
    "signInMethods.passwordSentApple": "We sent the link to the address you use with Apple.",
    "signInMethods.inUseApple":
      "This Apple account already has its own Example account. To use it here, sign in with Apple, delete that account in Account, then come back and add it.",
    "signInMethods.inUseGoogle":
      "This Google account already has its own Example account. To use it here, sign in with Google, delete that account in Account, then come back and add it.",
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
    "verifyEmail.check": "I've confirmed",
    "verifyEmail.lead": "We sent a confirmation link to {{email}}. Open it to continue.",
    "verifyEmail.notYet": "Not confirmed yet. Check your spam folder or resend the link.",
    "verifyEmail.resend": "Resend link",
    "verifyEmail.resent": "A new link is on its way.",
    "verifyEmail.title": "Check your email",
    "verifyEmail.useOther": "Use a different email",
  },
  "pt-BR": {
    "account.cancel": "Cancelar",
    "twoStep.statusOn": "Ativada",
    "twoStep.statusOff": "Desativada",
    "account.security": "Segurança",
    "account.signedInAs": "Conectado como",
    "account.signOut": "Sair",
    "deleteAccount.action": "Excluir conta",
    "deleteAccount.confirm": "Excluir sua conta?",
    "deleteAccount.finalTitle": "Excluir tudo de vez?",
    "deleteAccount.finalDetail": "Tudo em {{email}} vai sumir. O Example não consegue recuperar.",
    "deleteAccount.finalAction": "Excluir de vez",
    "deleteAccount.keep": "Manter minha conta",
    "deleteAccount.detail": "O Example exclui {{email}}. Não dá para desfazer.",
    "forgot.back": "Voltar para entrar",
    "forgot.lead": "O Example envia um link para você criar uma nova senha.",
    "forgot.sent": "Se {{email}} tiver uma conta no Example, um link está a caminho.",
    "forgot.submit": "Me envie um link",
    "forgot.title": "Redefinir sua senha",
    "reset.done": "Sua nova senha está salva. Entre com ela.",
    "reset.password": "Nova senha",
    "reset.submit": "Salvar senha",
    "reset.title": "Criar uma nova senha",
    "signIn.email": "E-mail",
    "signIn.emailPlaceholder": "voce@exemplo.com",
    "signIn.ended": "Você saiu da conta. Entre de novo.",
    "signIn.error.invalid_email": "Esse endereço de e-mail não parece certo.",
    "signIn.error.invalid_reset_link": "Esse link expirou ou já foi usado. Peça um novo.",
    "signIn.error.invalid_password": "Use pelo menos 8 caracteres na senha.",
    "signIn.forgot": "Esqueceu a senha?",
    "signIn.inBrowser": "Continue no seu navegador.",
    "signIn.inBrowserCancel": "Cancelar",
    "signIn.inBrowserFailed": "Não deu para entrar. Tente de novo.",
    "signIn.or": "ou",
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
    "signIn.appleUnfinished":
      "A entrada com a Apple não terminou. Confira se este aparelho tem uma Conta Apple em Ajustes e tente de novo.",
    "signInMethods.title": "Formas de entrar",
    "signInMethods.apple": "Apple",
    "signInMethods.google": "Google",
    "signInMethods.password": "Senha",
    "signInMethods.added": "Adicionado",
    "signInMethods.passwordAdded": "Adicionada",
    "signInMethods.addApple": "Adicionar Apple",
    "signInMethods.addGoogle": "Adicionar Google",
    "signInMethods.addPassword": "Criar uma senha",
    "signInMethods.passwordConfirm": "Criar uma senha?",
    "signInMethods.passwordDetail":
      "Vamos enviar um link para {{email}}. Depois de escolher a senha, entre de novo em cada um dos seus aparelhos.",
    "signInMethods.passwordSend": "Enviar o link",
    "signInMethods.passwordSent": "Enviamos o link para {{email}}.",
    "signInMethods.passwordDetailApple":
      "Vamos enviar um link para o e-mail que você usa com a Apple. Depois de escolher a senha, entre de novo em cada um dos seus aparelhos.",
    "signInMethods.passwordSentApple": "Enviamos o link para o e-mail que você usa com a Apple.",
    "signInMethods.inUseApple":
      "Esta conta Apple já tem sua própria conta no Example. Para usá-la aqui, entre com a Apple, apague aquela conta em Conta e depois volte para adicioná-la.",
    "signInMethods.inUseGoogle":
      "Esta conta do Google já tem sua própria conta no Example. Para usá-la aqui, entre com o Google, apague aquela conta em Conta e depois volte para adicioná-la.",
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
    "verifyEmail.check": "Já confirmei",
    "verifyEmail.lead": "Enviamos um link de confirmação para {{email}}. Abra para continuar.",
    "verifyEmail.notYet": "Ainda não confirmado. Veja o spam ou reenvie o link.",
    "verifyEmail.resend": "Reenviar link",
    "verifyEmail.resent": "Um novo link está a caminho.",
    "verifyEmail.title": "Confirme seu e-mail",
    "verifyEmail.useOther": "Usar outro e-mail",
  },
};

const failures: Record<
  ExampleLocale,
  Partial<Record<AccountFailureCode, string>> & { other: string }
> = {
  en: {
    email_taken: "There's already an account with that email. Sign in instead.",
    invalid_password: "Use at least 8 characters for the password.",
    invalid_reset_link: "This link has expired or was already used. Ask for a new one.",
    invalid_email: "That email address doesn't look right.",
    sign_in_expired: "That took too long. Sign in again.",
    wrong_code: "That code isn't right. Check the app and try again.",
    wrong_email_or_password: "That email and password don't match.",
    wrong_password: "That password isn't right.",
    other: "Something went wrong. Try again.",
  },
  "pt-BR": {
    email_taken: "Já existe uma conta com esse e-mail. Entre nela.",
    invalid_password: "Use pelo menos 8 caracteres na senha.",
    invalid_reset_link: "Esse link expirou ou já foi usado. Peça um novo.",
    invalid_email: "Esse endereço de e-mail não parece certo.",
    sign_in_expired: "Demorou demais. Entre de novo.",
    wrong_code: "Esse código não está certo. Confira o app e tente de novo.",
    wrong_email_or_password: "Esse e-mail e essa senha não combinam.",
    wrong_password: "Essa senha não está certa.",
    other: "Algo deu errado. Tente de novo.",
  },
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
    refused: (status, code) => new Refused(status, code),
    malformed: (status, cause) => new Error(`Malformed HTTP ${status}`, { cause }),
  },
};

export function exampleProduct<Key extends ExampleKey>(locale: ExampleLocale): ScreenProduct<Key> {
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
