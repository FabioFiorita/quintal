export interface KeychainOptions {
  readonly accessGroup?: string;
  readonly keychainAccessible?: number;
}

export interface Keychain {
  getItemAsync(key: string, options?: KeychainOptions): Promise<string | null>;
  setItemAsync(key: string, value: string, options?: KeychainOptions): Promise<void>;
  deleteItemAsync(key: string, options?: KeychainOptions): Promise<void>;
}

export interface SharedSessionOptions {
  readonly key: string;
  readonly appGroup: string;
  readonly ownGroup: string;
  readonly keychain: Keychain;
  readonly afterFirstUnlock: number;
}

export interface SharedSessionStore {
  get(): Promise<string | null>;
  set(token: string | null): Promise<void>;
}

export function sharedSessionStore({
  key,
  appGroup,
  ownGroup,
  keychain,
  afterFirstUnlock,
}: SharedSessionOptions): SharedSessionStore {
  const shared: KeychainOptions = { accessGroup: appGroup, keychainAccessible: afterFirstUnlock };
  const before: KeychainOptions = { accessGroup: ownGroup };
  return {
    async get() {
      const token = await keychain.getItemAsync(key, shared);
      if (token !== null) return token;
      const fromBefore = await keychain.getItemAsync(key, before);
      if (fromBefore === null) return null;
      await keychain.setItemAsync(key, fromBefore, shared);
      await keychain.deleteItemAsync(key, before);
      return fromBefore;
    },
    async set(token) {
      if (token !== null) {
        await keychain.setItemAsync(key, token, shared);
        return;
      }
      await keychain.deleteItemAsync(key, shared);
      await keychain.deleteItemAsync(key, before);
    },
  };
}
