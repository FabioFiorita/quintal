export interface FirstRun {
  onboarded(): Promise<boolean>;
  markOnboarded(): Promise<void>;
  forget(): Promise<void>;
  aiNoticeSeen(): Promise<boolean>;
  markAiNoticeSeen(): Promise<void>;
}
