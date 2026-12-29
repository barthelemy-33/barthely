import vine from '@vinejs/vine'
import { DateTime } from 'luxon'

// Codes interdits : ils masqueraient les pages de l'application
const reservedCodes = [
  'admin',
  'api',
  'api-keys',
  'assets',
  'change-password',
  'forgot-password',
  'goToUrl',
  'health',
  'login',
  'logout',
  'profile',
  'register',
  'reset-password',
  'urls',
  'verify-email',
]

const originalUrl = () =>
  vine
    .string()
    .trim()
    .url({ protocols: ['http', 'https'], require_protocol: true })
    .maxLength(2048)

// Lettres, chiffres et . _ @ - (le premier caractère est une lettre ou un chiffre)
const shortCode = () =>
  vine
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9._@-]*$/)
    .maxLength(50)
    .notIn(reservedCodes)

export const createUrlValidator = vine.compile(
  vine.object({
    originalUrl: originalUrl(),
    shortUrl: shortCode().optional(),
    isQr: vine.boolean().optional(),
  })
)

export const updateUrlValidator = vine.compile(
  vine.object({
    originalUrl: originalUrl().optional(),
    shortUrl: shortCode().optional(),
    // Absent : on garde le mot de passe. Vide : le lien est ouvert à tous
    password: vine.string().minLength(4).maxLength(100).nullable().optional(),
    // Absente : on garde la date. Vide : le lien n'expire plus
    expiresOn: vine
      .date({ formats: ['YYYY-MM-DD'] })
      .nullable()
      .transform((value) => (value ? DateTime.fromJSDate(value) : null))
      .optional(),
  })
)
