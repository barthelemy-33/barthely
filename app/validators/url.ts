import vine from '@vinejs/vine'
import { DateTime } from 'luxon'
import { MAX_TAGS, TAG_LENGTH } from '#services/tags'

// Codes interdits : ils masqueraient les pages de l'application
const reservedCodes = [
  'admin',
  'analytics',
  'api',
  'api-keys',
  'assets',
  'change-password',
  'forgot-password',
  'goToUrl',
  'health',
  'home',
  'links',
  'login',
  'logout',
  'profile',
  'qr-codes',
  'register',
  'reset-password',
  'urls',
  'verify-email',
  'webhooks',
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

// Absent : on garde le titre. Vide : on affiche le nom du site
const title = () => vine.string().trim().maxLength(100).nullable().optional()

// Absentes : on garde les étiquettes. Liste vide : on les retire toutes
const tags = () =>
  vine
    .array(
      vine
        .string()
        .trim()
        .minLength(1)
        .maxLength(TAG_LENGTH)
        .transform((value) => value.replace(/\s+/g, ' '))
    )
    .maxLength(MAX_TAGS)
    .optional()

export const createUrlValidator = vine.compile(
  vine.object({
    originalUrl: originalUrl(),
    shortUrl: shortCode().optional(),
    isQr: vine.boolean().optional(),
    title: title(),
  })
)

// Absent : on garde le mot de passe. Vide : le lien est ouvert à tous
const password = () => vine.string().minLength(4).maxLength(100).nullable().optional()

// Absente : on garde la date. Vide : le lien n'expire plus
const expiresOn = () =>
  vine
    .date({ formats: ['YYYY-MM-DD'] })
    .nullable()
    .transform((value) => (value ? DateTime.fromJSDate(value) : null))
    .optional()

export const updateUrlValidator = vine.compile(
  vine.object({
    originalUrl: originalUrl().optional(),
    title: title(),
    tags: tags(),
    shortUrl: shortCode().optional(),
    password: password(),
    expiresOn: expiresOn(),
  })
)

// Dans l'API, « shortCode » est le code et « shortUrl » l'adresse complète
export const apiCreateLinkValidator = vine.compile(
  vine.object({
    originalUrl: originalUrl(),
    shortCode: shortCode().optional(),
    isQr: vine.boolean().optional(),
    title: title(),
    tags: tags(),
    password: password(),
    expiresOn: expiresOn(),
  })
)

export const apiUpdateLinkValidator = vine.compile(
  vine.object({
    originalUrl: originalUrl().optional(),
    title: title(),
    tags: tags(),
    shortCode: shortCode().optional(),
    password: password(),
    expiresOn: expiresOn(),
  })
)
