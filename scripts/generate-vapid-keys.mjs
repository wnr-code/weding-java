import { generateKeyPairSync } from "node:crypto";

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const privateJwk = privateKey.export({ format: "jwk" });
const publicJwk = publicKey.export({ format: "jwk" });
const encode = (value) => Buffer.from(value, "base64url");
const publicBytes = Buffer.concat([Buffer.from([4]), encode(publicJwk.x), encode(publicJwk.y)]);
console.log("VAPID_PUBLIC_KEY=" + publicBytes.toString("base64url"));
console.log("VAPID_PRIVATE_KEY=" + privateJwk.d);
console.log("Simpan sebagai Secret di Cloudflare Worker. Jangan commit atau bagikan private key.");
