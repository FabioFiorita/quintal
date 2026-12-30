import { sandboxHost, type OpenSandbox } from "./host.ts";

export function sandboxesInProcess(open: OpenSandbox) {
  const host = "http://sandbox.test";
  const { answer } = sandboxHost(open);
  return {
    host,
    async fetch(input: RequestInfo | URL, init?: RequestInit) {
      const request = new Request(input, init);
      request.headers.set("origin", host);
      const response = await answer(request);
      if (!response) throw new Error(`Nothing answers ${request.url}.`);
      return response;
    },
  };
}
