export function en<const Name extends string>(name: Name) {
  return {
    "import.bringingBody": `This takes a few seconds. Keep ${name} open until it finishes.`,
    "import.continue": "Continue",
    "import.notNow": "Not now",
    "import.offerLater": "You can also do this later in Settings.",
    "import.tryAgain": "Try again",
    "welcomeBack.accountSignInTitle": "Sign in to your account",
    "welcomeBack.accountTitle": "Create your account",
    "welcomeBack.continue": "See what changed",
    "welcomeBack.createAccount": "Continue to account",
    "welcomeBack.noteHeading": "A note from Fábio",
    "welcomeBack.noteRebuild": `The old version reached limits that made sync bugs and new features hard to fix. I rebuilt ${name} from the ground up with everything I have learned since, so it can stay reliable and keep getting better.`,
    "welcomeBack.proNote":
      "Bought Pro before? It still counts. You can restore it right after you sign in.",
    "welcomeBack.signature": `Fábio, creator of ${name}`,
    "welcomeBack.title": `Welcome back to ${name}`,
    "welcomeBack.whatsNewTitle": "Why an account, and what is new",
  } as const;
}
