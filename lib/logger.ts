/**
 * Minimal structured logger. One JSON object per line makes logs searchable
 * without adding a paid logging service. Sentry (free tier) can be wired in
 * later behind the SENTRY_DSN env var without changing call sites.
 */

type LogMeta = Record<string, unknown>

function emit(level: "info" | "warn" | "error", message: string, meta: LogMeta) {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    message,
    ...meta,
  })
  if (level === "error") console.error(line)
  else if (level === "warn") console.warn(line)
  else console.info(line)
}

export const logger = {
  info: (message: string, meta: LogMeta = {}) => emit("info", message, meta),
  warn: (message: string, meta: LogMeta = {}) => emit("warn", message, meta),
  error: (message: string, meta: LogMeta = {}) => emit("error", message, meta),
}
