import { useAppLanguage } from "@quintal/i18n/language";
import type { ImportWords } from "../locales/index.ts";

interface WordsOfEachApp {
  "import.adjusted": "{{number}}";
  "import.adjustedOne": string;
  "import.bringIn": string;
  "import.bringing": string;
  "import.doneBody": string;
  "import.doneTitle": string;
  "import.failedBody": string;
  "import.failedTitle": string;
  "import.leftBehind": "{{number}}";
  "import.leftBehindOne": string;
  "import.offerBody": string;
  "import.offerTitle": string;
  "import.receiptBody": "{{date}}";
  "import.receiptTitle": string;
  "import.row": string;
  "import.rowDetail": string;
  "import.rowImported": string;
  "import.willAdjust": "{{number}}";
  "import.willAdjustOne": string;
  "import.willLeaveBehind": "{{number}}";
  "import.willLeaveBehindOne": string;
  "onboarding.back": string;
  "onboarding.position": "{{position}} {{total}}";
  "onboarding.signIn": string;
  "welcomeBack.accountLead": string;
  "welcomeBack.lead": string;
  "welcomeBack.new1Detail": string;
  "welcomeBack.new1Title": string;
  "welcomeBack.new2Detail": string;
  "welcomeBack.new2Title": string;
  "welcomeBack.new3Detail": string;
  "welcomeBack.new3Title": string;
  "welcomeBack.noteOrigin": string;
  "welcomeBack.proNote": string;
  "welcomeBack.whatsNewLead": string;
}

export function useImportLanguage() {
  return useAppLanguage<ImportWords & WordsOfEachApp>();
}
