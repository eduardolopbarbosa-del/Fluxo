import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// AES-256-GCM. ENCRYPTION_KEY = 32 bytes em base64 (fica só nas variáveis do Vercel).
// Aceita o valor com aspas ou espaços sobrando; se não for base64 de 32 bytes, deriva 32 bytes com SHA-256.
function key() {
  const raw = (process.env.ENCRYPTION_KEY ?? "").trim().replace(/^['"]|['"]$/g, "").trim();
  if (raw.length < 16) throw new Error("ENCRYPTION_KEY ausente ou curta demais.");
  const b = Buffer.from(raw, "base64");
  return b.length === 32 ? b : createHash("sha256").update(raw).digest();
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), data.toString("base64")].join(".");
}

export function decrypt(payload: string): string {
  const [v, iv, tag, data] = payload.split(".");
  if (v !== "v1") throw new Error("Formato de chave criptografada desconhecido.");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
}
