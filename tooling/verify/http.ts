type ResponseCheck = (response: Response) => boolean | Promise<boolean>;

export interface Readiness {
  path: string;
  check: ResponseCheck;
}

export async function responds(url: string, check?: ResponseCheck) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(500) });
    return response.ok && (check ? await check(response) : true);
  } catch {
    return false;
  }
}
