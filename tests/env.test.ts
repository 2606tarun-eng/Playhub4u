import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  envOptional,
  envRequired,
  getAuthSecret,
  getMongoUri,
  isProduction,
  resetEnvCache,
} from "@/lib/env"

const keys = ["MONGODB_URI", "AUTH_SECRET", "NODE_ENV", "OPTIONAL_TEST_VAR"] as const
const saved: Record<string, string | undefined> = {}
const env = process.env as Record<string, string | undefined>

beforeEach(() => {
  resetEnvCache()
  for (const key of keys) saved[key] = env[key]
  env.NODE_ENV = "test"
})

afterEach(() => {
  for (const key of keys) {
    const value = saved[key]
    if (value === undefined) delete env[key]
    else env[key] = value
  }
  resetEnvCache()
})

describe("env helpers", () => {
  it("returns a configured required variable", () => {
    process.env.MONGODB_URI = "mongodb://localhost:27017"
    expect(getMongoUri()).toBe("mongodb://localhost:27017")
  })

  it("throws a clear error when a required variable is missing", () => {
    delete process.env.MONGODB_URI
    expect(() => getMongoUri()).toThrow("MONGODB_URI")
  })

  it("enforces a minimum length for secrets", () => {
    process.env.OPTIONAL_TEST_VAR = "short"
    expect(() => envRequired("OPTIONAL_TEST_VAR", 24)).toThrow("OPTIONAL_TEST_VAR")
  })

  it("returns an optional variable with a fallback", () => {
    delete process.env.OPTIONAL_TEST_VAR
    expect(envOptional("OPTIONAL_TEST_VAR", "fallback")).toBe("fallback")
  })

  it("uses the dev fallback secret outside production", () => {
    delete process.env.AUTH_SECRET
    expect(isProduction()).toBe(false)
    expect(getAuthSecret().length).toBeGreaterThan(0)
  })

  it("refuses to boot in production without a real auth secret", () => {
    env.NODE_ENV = "production"
    delete env.AUTH_SECRET
    expect(() => getAuthSecret()).toThrow("AUTH_SECRET")
  })
})
