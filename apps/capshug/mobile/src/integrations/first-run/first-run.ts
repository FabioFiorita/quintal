export interface FirstRun {
  onboarded(): Promise<boolean>;
  markOnboarded(): Promise<void>;
  forget(): Promise<void>;
}
