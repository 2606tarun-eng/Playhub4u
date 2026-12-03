import { z } from "zod"

/**
 * All request bodies are validated here before they touch business logic.
 * Schemas also normalize values (trim / lowercase) so downstream code never
 * has to repeat that work.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const OTP_REGEX = /^\d{6}$/
const REF_REGEX = /^[a-z0-9_]{3,24}$/
const UPI_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/
const FP_HASH_REGEX = /^[a-f0-9]{64}$/i

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .regex(EMAIL_REGEX, "Please enter a valid email address.")

export const otpSchema = z
  .string()
  .trim()
  .regex(OTP_REGEX, "Enter the 6-digit OTP code from your email.")

export const refSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((value) => value === "" || REF_REGEX.test(value), {
    message: "Invalid referral code.",
  })
  .optional()
  .default("")

export const deviceFingerprintSchema = z.object({
  fpHash: z
    .string()
    .regex(FP_HASH_REGEX, "Invalid device fingerprint.")
    .transform((value) => value.toLowerCase()),
  platform: z.string().trim().max(64).optional().default("unknown"),
  timezone: z.string().trim().max(64).optional().default("unknown"),
  screenRes: z.string().trim().max(32).optional().default("unknown"),
})

export const otpSendSchema = z.object({
  email: emailSchema,
})

export const otpVerifySchema = z.object({
  email: emailSchema,
  otp: otpSchema,
  ref: refSchema,
  fp: deviceFingerprintSchema.nullable().optional().default(null),
})

export const upiIdSchema = z
  .string()
  .trim()
  .max(300)
  .regex(UPI_REGEX, "Please enter a valid UPI ID (e.g. name@okaxis).")

export const withdrawSchema = z.object({
  upiId: upiIdSchema,
  fp: deviceFingerprintSchema.nullable().optional().default(null),
})

export const watchCompleteSchema = z.object({
  videoId: z.string().trim().min(1).max(128),
  watchedSeconds: z
    .number()
    .refine(Number.isFinite, "Must be a finite number.")
    .min(0),
})

export const adminReviewSchema = z.object({
  action: z.enum(["approve", "reject", "pay"]),
  utr: z.string().trim().min(1).max(64).optional(),
})

export const postbackParamsSchema = z.record(z.string(), z.string())

export type OtpSendInput = z.infer<typeof otpSendSchema>
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>
export type WithdrawInput = z.infer<typeof withdrawSchema>
export type WatchCompleteInput = z.infer<typeof watchCompleteSchema>
