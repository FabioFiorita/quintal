export interface CapshugCommands {
  alarmsOf(deviceId: string): Promise<string[]>;
  runJobs(): Promise<void>;
  limitAiTo(limit: number): void;
}
