import vine from '@vinejs/vine'
import { DateTime } from 'luxon'
import { isOwnSite } from '../utils/app_url.js'
import { isReservedCode } from '../utils/reserved_codes.js'
import { MESSAGE_MAX } from '../utils/whatsapp.js'
import { MAX_TAGS, TAG_LENGTH } from '#services/tags'

// En modification, la valeur actuelle est toujours acceptée : un ancien lien
// dont le code est devenu réservé doit rester modifiable
export interface CurrentLink {
  currentCode?: string
  currentUrl?: string
}

const notReserved = vine.createRule((value, _options, field) => {
  if (typeof value !== 'string' || value === field.meta.currentCode) {
    return
  }
  if (isReservedCode(value)) {
    field.report("Ce code est réservé par l'application", 'notIn', field)
  }
})

// Un lien vers Barthely pourrait tourner en rond, ou cacher un lien bloqué
const notOwnSite = vine.createRule((value, _options, field) => {
  if (typeof value !== 'string' || !field.isValid || value === field.meta.currentUrl) {
    return
  }
  if (isOwnSite(value)) {
    field.report(
      'Ce lien pointe déjà vers Barthely : colle l’adresse du site final',
      'ownSite',
      field
    )
  }
})

const URL_MAX = 2048
export const isTooLong = (address: string): boolean => address.length > URL_MAX

const originalUrl = () =>
  vine
    .string()
    .trim()
    .url({ protocols: ['http', 'https'], require_protocol: true })
    .maxLength(URL_MAX)
    .use(notOwnSite())

// Lettres, chiffres et . _ @ - (le premier caractère est une lettre ou un chiffre)
const shortCode = () =>
  vine
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9._@-]*$/)
    .maxLength(50)
    .use(notReserved())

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

export const createWhatsappValidator = vine.compile(
  vine.object({
    phone: vine.string().trim().maxLength(30),
    message: vine.string().maxLength(MESSAGE_MAX).nullable().optional(),
    shortUrl: shortCode().optional(),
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

export const updateUrlValidator = vine.withMetaData<CurrentLink>().compile(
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

export const apiUpdateLinkValidator = vine.withMetaData<CurrentLink>().compile(
  vine.object({
    originalUrl: originalUrl().optional(),
    title: title(),
    tags: tags(),
    shortCode: shortCode().optional(),
    password: password(),
    expiresOn: expiresOn(),
  })
)
