export interface FileTransport {
  upload(url: string, init: RequestInit & { readonly body: Blob }): Promise<Response>;
  download(url: string, init: RequestInit): Promise<Blob>;
}

export class RefusedDownload extends Error {
  readonly response: Response;

  constructor(response: Response) {
    super(`The server refused the download with status ${response.status}.`);
    this.name = "RefusedDownload";
    this.response = response;
  }
}

export function fetchFileTransport(send: typeof fetch = fetch): FileTransport {
  return {
    upload: (url, init) => send(url, init),
    async download(url, init) {
      const response = await send(url, init);
      if (!response.ok) throw new RefusedDownload(response);
      return response.blob();
    },
  };
}
