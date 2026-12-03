import crypto from "crypto"
import { getKeyMaterial } from "@/lib/env"

function deriveAesKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(`aes256:${getKeyMaterial()}`)
    .digest()
}

export function hashIdentifier(value: string): string {
  return crypto
    .createHmac("sha256", getKeyMaterial())
    .update(value.trim().toLowerCase())
    .digest("hex")
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12)
  const key = deriveAesKey()
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(".")
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted payload format")
  }
  const [ivB64, tagB64, dataB64] = parts
  const iv = Buffer.from(ivB64, "base64url")
  const tag = Buffer.from(tagB64, "base64url")
  const data = Buffer.from(dataB64, "base64url")
  const key = deriveAesKey()

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(data), decipher.final()]).toString(
    "utf8"
  )
}

export function maskUpiId(upiId: string): string {
  const clean = upiId.trim()
  const atIndex = clean.indexOf("@")
  if (atIndex <= 0) return "***"
  const handle = clean.slice(0, atIndex)
  const bank = clean.slice(atIndex)
  if (handle.length <= 2) return `${handle[0] || "*"}***${bank}`
  return `${handle.slice(0, 2)}***${handle.slice(-1)}${bank}`
}

/** Constant-time comparison for secrets and signatures. */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim(), "utf8")
  const bufB = Buffer.from(b.trim(), "utf8")
  if (bufA.length === 0 || bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown"
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown"
}
