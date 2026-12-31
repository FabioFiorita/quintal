export interface AppSchemes {
  readonly production: string;
  readonly development: string;
}

export const isDevServer = (server: string) => new URL(server).hostname.startsWith("dev.");

export const schemeOn = ({ production, development }: AppSchemes, server: string) =>
  isDevServer(server) ? development : production;

export const windowOrigins = ({ production, development }: AppSchemes) =>
  [production, development].map((scheme) => `${scheme}://app`);

export const phoneOrigins = ({ production, development }: AppSchemes) =>
  [production, development].map((scheme) => `${scheme}://`);
