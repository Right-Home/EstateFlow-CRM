import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";

function getKey(): Buffer {
  const encoded = process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY;
  if (!encoded) throw new Error("WHATSAPP_TOKEN_ENCRYPTION_KEY is not configured");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("WHATSAPP_TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes");
  return key;
}

/** Encrypt provider credentials before persisting them. Never send decrypted tokens to a client. */
export function encryptWhatsAppToken(token: string): string {
  if (!token.trim()) throw new Error("WhatsApp token cannot be empty");
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), ciphertext.toString("base64")].join(".");
}

/** Decrypt only in trusted server-side code immediately before a provider request. */
export function decryptWhatsAppToken(payload: string): string {
  const [version, ivPart, tagPart, dataPart, ...extra] = payload.split(".");
  if (version !== "v1" || !ivPart || !tagPart || !dataPart || extra.length) {
    throw new Error("Invalid encrypted WhatsApp token payload");
  }
  const decipher = createDecipheriv(ALGORITHM, getKey(), Buffer.from(ivPart, "base64"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataPart, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
