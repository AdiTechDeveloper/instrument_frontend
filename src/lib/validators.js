import { z } from 'zod'

export const requiredString = (label, max = 255) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`)

export const optionalString = (label, max = 255) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .transform((v) => (v === '' ? null : v))

export const emailField = (max = 150) =>
  z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Enter a valid email address')
    .max(max, `Email must be at most ${max} characters`)

const NAME_RE = /^[\p{L}\s.'-]+$/u
const LETTERS_RE = /^[\p{L}\s]+$/u

export const nameField = (label, max = 120) =>
  requiredString(label, max).regex(NAME_RE, `${label} can contain letters only`)

export const lettersField = (label, max = 80) =>
  requiredString(label, max).regex(LETTERS_RE, `${label} can contain letters only`)

const MOBILE_RE = /^[6-9]\d{9}$/
export const MOBILE_MESSAGE = 'Enter a 10-digit mobile number (starting with 6, 7, 8 or 9)'

/** Mobile: 10 digits, 6-9 se shuru. Khaali = null (required ho to error). */
export const mobileField = ({ required = false, label = 'Mobile number' } = {}) =>
  z
    .string()
    .trim()
    .refine((v) => !required || v !== '', `${label} is required`)
    .refine((v) => v === '' || MOBILE_RE.test(v), MOBILE_MESSAGE)
    .transform((v) => (v === '' ? null : v))

/** Office / landline: koi bhi 10 digits (STD code ke saath, aage ka 0 nahi). */
export const tenDigitPhoneField = () =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{10}$/.test(v), 'Enter a 10-digit number (landline with the STD code, without the leading 0)')
    .transform((v) => (v === '' ? null : v))

/** Videsh ka number bhi chale: 6 se 15 digits, country code ke saath. */
export const intlPhoneField = () =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{6,15}$/.test(v), 'Use digits only (6 to 15), with the country code for a number abroad.')
    .transform((v) => (v === '' ? null : v))

export const urlField = (max = 255) =>
  z
    .string()
    .trim()
    .max(max, `Website must be at most ${max} characters`)
    .refine((v) => v === '' || /^https?:\/\/.+\..+/i.test(v), 'Enter a valid URL (https://...)')
    .transform((v) => (v === '' ? null : v))

export const optionalEmail = (max = 150) =>
  z
    .string()
    .trim()
    .max(max, `Email must be at most ${max} characters`)
    .refine((v) => v === '' || z.string().email().safeParse(v).success, 'Enter a valid email address')
    .transform((v) => (v === '' ? null : v))