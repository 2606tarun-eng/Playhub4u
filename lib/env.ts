/**
 * Single place where environment variables are read and validated.
 *
 * Nothing is read at module load time, so `next build` never fails just
 * because a secret is not present in the build environment. Secrets are
 * checked the first time a server function actually needs them.
 */

const cache = new Map<string, string>()

const DEV_FALLBACK_SECRET = "playhub4u-dev-secret-change-in-production"

export function resetEnvCache(): void {
  cache.clear()
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production"
}

export function envOptional(name: string, fallback = ""): string {
  const cached = cache.get(name)
  if (cached !== undefined) return cached
  const value = process.env[name]?.trim()
  const resolved = value || fallback
  cache.set(name, resolved)
  return resolved
}

export function envRequired(name: string, minLength = 1): string {
  const value = envOptional(name)
  if (!value || value.length < minLength) {
    throw new Error(
      minLength > 1
        ? `${name} must be set (minimum ${minLength} characters).`
        : `${name} environment variable is not configured.`
    )
  }
  return value
}

export function getMongoUri(): string {
  const uri = process.env.MONGODB_URI?.trim()
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not configured.")
  }
  return uri
}

export function getDbName(): string {
  return envOptional("MONGODB_DB", "playhub4u")
}

export function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim()
  if (configured && configured.length >= 24) return configured
  if (isProduction()) {
    throw new Error(
      "AUTH_SECRET must be set (minimum 24 characters) in production."
    )
  }
  return configured || DEV_FALLBACK_SECRET
}

/** Key material used by the encryption vault and identifier hashing. */
export function getKeyMaterial(): string {
  const encKey = process.env.DATA_ENCRYPTION_KEY?.trim()
  if (encKey && encKey.length >= 24) return encKey

  const authSecret = process.env.AUTH_SECRET?.trim()
  if (isProduction()) {
    if (authSecret && authSecret.length >= 24) return authSecret
    throw new Error(
      "DATA_ENCRYPTION_KEY (or AUTH_SECRET >= 24 chars) must be set in production."
    )
  }
  return encKey || authSecret || DEV_FALLBACK_SECRET
}

export function isMaintenanceMode(): boolean {
  return process.env.MAINTENANCE_MODE !== "false"
}

export interface SmtpConfig {
  user: string
  pass: string
  host: string
  port: number
  from: string
}

export function getSmtpConfig(): SmtpConfig | null {
  const user = process.env.SMTP_USER?.trim()
  const pass = process.env.SMTP_PASS?.trim()
  if (!user || !pass) return null
  const port = Number(process.env.SMTP_PORT || 465)
  return {
    user,
    pass,
    host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port: Number.isFinite(port) ? port : 465,
    from: process.env.SMTP_FROM?.trim() || `"playhub4u" <${user}>`,
  }
}

export function optionalEnvFlag(name: string): boolean {
  return process.env[name]?.trim().toLowerCase() === "true"
}
