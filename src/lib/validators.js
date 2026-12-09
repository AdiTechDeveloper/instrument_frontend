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
const PHONE_RE = /^[\d+\-\s()]*$/

export const nameField = (label, max = 120) =>
  requiredString(label, max).regex(NAME_RE, `${label} can contain letters only`)

export const lettersField = (label, max = 80) =>
  requiredString(label, max).regex(LETTERS_RE, `${label} can contain letters only`)

export const phoneField = (max = 30) =>
  z
    .string()
    .trim()
    .max(max, `Phone must be at most ${max} characters`)
    .regex(PHONE_RE, 'Phone can contain digits, +, -, spaces and brackets only')
    .refine((v) => v === '' || v.replace(/\D/g, '').length >= 7, 'Enter a valid phone number')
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