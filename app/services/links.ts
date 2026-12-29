import hash from '@adonisjs/core/services/hash'
import db from '@adonisjs/lucid/services/db'
import type { DateTime } from 'luxon'
import Url from '#models/url'
import { matchTags } from '#services/tags'
import { notifyWebhooks } from '#services/webhooks'
import { appUrl } from '../utils/app_url.js'
import { isReservedCode } from '../utils/reserved_codes.js'
import { generateShortCode } from '../utils/short_code.js'

// Réglages communs au site et à l'API. Absent : on ne change rien. null : on retire.
export interface LinkChanges {
  originalUrl?: string
  shortCode?: string
  title?: string | null
  tags?: string[]
  expiresOn?: DateTime | null
  password?: string | null
}

type LinkError = { status: number; message: string }
type LinkResult = { url: Url; error?: undefined } | { url?: undefined; error: LinkError }

const UNIQUE_VIOLATION = '23505' // code d'erreur de PostgreSQL
const TAKEN: LinkError = { status: 409, message: 'Ce code court est déjà utilisé' }
const RETIRED: LinkError = {
  status: 409,
  message: 'Ce code a déjà servi à un autre lien : choisis-en un nouveau',
}
// Sinon le propriétaire pourrait contourner le blocage
const BLOCKED: LinkError = { status: 403, message: 'Ce lien a été bloqué par un administrateur' }

// Un code supprimé reste pris pour toujours : il est peut-être imprimé quelque part
const codeError = async (code: string): Promise<LinkError | null> => {
  if (await Url.findBy('shortUrl', code)) {
    return TAKEN
  }
  if (await db.from('retired_codes').where('code', code).first()) {
    return RETIRED
  }
  return null
}

// Faux si une autre demande a pris le même code au même instant
const saveUnlessTaken = async (url: Url): Promise<boolean> => {
  try {
    await url.save()
    return true
  } catch (error) {
    if (error.code === UNIQUE_VIOLATION) {
      return false
    }
    throw error
  }
}

const freeCode = async (): Promise<string> => {
  let code: string
  do {
    code = generateShortCode(6)
  } while (isReservedCode(code) || (await codeError(code)))
  return code
}

const applyOptions = async (
  url: Url,
  { title, tags, expiresOn, password }: LinkChanges
): Promise<void> => {
  if (title !== undefined) {
    url.title = title
  }
  // Les étiquettes appartiennent à un compte
  if (tags !== undefined && url.userId) {
    url.tags = await matchTags(url.userId, tags)
  }
  if (expiresOn !== undefined) {
    url.expiresOn = expiresOn
  }
  if (password !== undefined) {
    url.password = password ? await hash.make(password) : null
  }
}

export type NewLink = LinkChanges & { originalUrl: string; userId: number | null; isQr?: boolean }

export const createLink = async (data: NewLink): Promise<LinkResult> => {
  if (data.shortCode) {
    const error = await codeError(data.shortCode)
    if (error) {
      return { error }
    }
  }
  const url = new Url()
  url.merge({
    originalUrl: data.originalUrl,
    shortUrl: data.shortCode ?? (await freeCode()),
    userId: data.userId,
    isQr: data.isQr ?? false,
  })
  await applyOptions(url, data)
  if (!(await saveUnlessTaken(url))) {
    return { error: TAKEN }
  }
  await notifyWebhooks(url.userId, 'link.created', serializeLink(url))
  return { url }
}

export const updateLink = async (url: Url, changes: LinkChanges): Promise<LinkResult> => {
  if (url.blockedAt) {
    return { error: BLOCKED }
  }
  const { originalUrl, shortCode } = changes
  if (shortCode && shortCode !== url.shortUrl) {
    const error = await codeError(shortCode)
    if (error) {
      return { error }
    }
    url.shortUrl = shortCode
  }
  if (originalUrl) {
    url.originalUrl = originalUrl
  }
  await applyOptions(url, changes)
  if (!(await saveUnlessTaken(url))) {
    return { error: TAKEN }
  }
  await notifyWebhooks(url.userId, 'link.updated', serializeLink(url))
  return { url }
}

export const deleteLink = async (url: Url): Promise<LinkResult> => {
  if (url.blockedAt) {
    return { error: BLOCKED }
  }
  await url.delete()
  await notifyWebhooks(url.userId, 'link.deleted', serializeLink(url))
  return { url }
}

// Un lien tel que l'API le montre : jamais le mot de passe, même haché
export const serializeLink = (url: Url) => ({
  id: url.id,
  isQr: url.isQr,
  shortCode: url.shortUrl,
  shortUrl: appUrl(url.shortUrl),
  originalUrl: url.originalUrl,
  title: url.title ?? null,
  tags: url.tags ?? [],
  expiresOn: url.expiresOn?.toISODate() ?? null,
  isExpired: url.isExpired,
  isProtected: Boolean(url.password),
  isBlocked: Boolean(url.blockedAt),
  createdAt: url.createdAt.toUTC().toISO(),
  updatedAt: url.updatedAt.toUTC().toISO(),
})
