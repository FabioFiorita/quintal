export interface TastikCommands {
  limitAiTo(limit: number): void;
  forgetStarterList(): Promise<void>;
}
