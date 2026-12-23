import { decryptWhatsAppToken, encryptWhatsAppToken } from "./token-crypto";

describe("WhatsApp token encryption", () => {
  beforeEach(() => {
    process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  });

  it("round-trips a provider token", () => {
    const encrypted = encryptWhatsAppToken("secret-provider-token");
    expect(encrypted).not.toContain("secret-provider-token");
    expect(decryptWhatsAppToken(encrypted)).toBe("secret-provider-token");
  });

  it("uses a fresh IV for each encryption", () => {
    const first = encryptWhatsAppToken("same-token");
    const second = encryptWhatsAppToken("same-token");
    expect(first).not.toBe(second);
  });

  it("rejects a tampered ciphertext", () => {
    const encrypted = encryptWhatsAppToken("secret-provider-token");
    const parts = encrypted.split(".");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(() => decryptWhatsAppToken(parts.join("."))).toThrow();
  });

  it("rejects a missing encryption key", () => {
    delete process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY;
    expect(() => encryptWhatsAppToken("token")).toThrow(/not configured/);
  });
});
