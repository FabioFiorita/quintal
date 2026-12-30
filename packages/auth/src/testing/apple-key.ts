export async function testAppleKey() {
  const algorithm = { name: "ECDSA", namedCurve: "P-256" };
  const keys = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
  if (!("privateKey" in keys)) throw new Error("ECDSA key generation returned a single key.");
  const { publicKey, privateKey } = keys;
  const pkcs8 = (await crypto.subtle.exportKey("pkcs8", privateKey)) as ArrayBuffer;
  const encoded = btoa(String.fromCodePoint(...new Uint8Array(pkcs8)));
  return {
    publicKey,
    privateKey: `-----BEGIN PRIVATE KEY-----\n${encoded}\n-----END PRIVATE KEY-----`,
  };
}
