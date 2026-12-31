export interface AppSchemes {
  readonly production: string;
  readonly preview: string;
}

export const isPreviewServer = (server: string) => new URL(server).hostname.startsWith("preview.");

export const schemeOn = ({ production, preview }: AppSchemes, server: string) =>
  isPreviewServer(server) ? preview : production;

export const windowOrigins = ({ production, preview }: AppSchemes) =>
  [production, preview].map((scheme) => `${scheme}://app`);

export const phoneOrigins = ({ production, preview }: AppSchemes) =>
  [production, preview].map((scheme) => `${scheme}://`);
