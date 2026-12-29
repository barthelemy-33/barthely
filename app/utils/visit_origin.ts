import type { HttpRequest } from '@adonisjs/core/http'
import env from '#start/env'

export const DEVICES = {
  mobile: 'Mobile',
  tablet: 'Tablette',
  desktop: 'Ordinateur',
}

// Liste fermée : on ne garde jamais l'adresse de la page d'où vient le visiteur
export const SOURCES = {
  qr: 'QR code scanné',
  facebook: 'Facebook',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  tiktok: 'TikTok',
  x: 'X (Twitter)',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  telegram: 'Telegram',
  email: 'Email',
  google: 'Google',
  other: 'Autre site',
  direct: 'Direct ou inconnu',
}

export type Device = keyof typeof DEVICES
export type Source = keyof typeof SOURCES

// Sites et applications Android. L'email passe avant Google, à cause de mail.google.com
const HOSTS: [Source, RegExp][] = [
  ['facebook', /(^|\.)(facebook|messenger|fb)\.com$|^com\.facebook\./],
  ['instagram', /(^|\.)instagram\.com$|^com\.instagram\./],
  ['whatsapp', /(^|\.)whatsapp\.com$|^wa\.me$|^com\.whatsapp/],
  ['tiktok', /(^|\.)tiktok\.com$|^com\.zhiliaoapp\./],
  ['x', /(^|\.)(twitter|x)\.com$|^t\.co$|^com\.twitter\./],
  ['linkedin', /(^|\.)linkedin\.com$|^lnkd\.in$|^com\.linkedin\./],
  ['youtube', /(^|\.)youtube\.com$|^youtu\.be$|^com\.google\.android\.youtube$/],
  ['telegram', /(^|\.)telegram\.org$|^t\.me$|^org\.telegram\./],
  ['email', /(^|\.)mail\.|^outlook\.|^com\.google\.android\.gm$/],
  ['google', /(^|\.)google(\.[a-z]{2,3}){1,2}$|^com\.google\.android\./],
]

// Navigateurs intégrés aux applications, qui n'indiquent pas toujours la page d'avant
const APPS: [Source, RegExp][] = [
  ['instagram', /\binstagram\b/i],
  ['facebook', /\bFB(AN|AV|_IAB)\b/],
  ['tiktok', /musical_ly|bytedance|tiktok/i],
  ['linkedin', /\bLinkedInApp\b/i],
]

const isSource = (value: unknown): value is Source =>
  typeof value === 'string' && Object.hasOwn(SOURCES, value)

export const deviceOf = (userAgent: string): Device => {
  if (/ipad|tablet/i.test(userAgent)) {
    return 'tablet'
  }
  // Opera Mini ne dit pas « Mobile » sur Android
  if (/mobi|iphone|ipod|opera mini/i.test(userAgent)) {
    return 'mobile'
  }
  return /android/i.test(userAgent) ? 'tablet' : 'desktop'
}

const hostOf = (referrer: string): string => {
  return URL.canParse(referrer) ? new URL(referrer).hostname.toLowerCase() : ''
}

const matching = (rules: [Source, RegExp][], text: string): Source | undefined =>
  rules.find(([, rule]) => rule.test(text))?.[0]

export const sourceOf = (request: HttpRequest): Source => {
  if ('qr' in request.qs()) {
    return 'qr'
  }
  // Lien protégé : la page du mot de passe renvoie la source trouvée à l'arrivée
  const { source } = request.body()
  if (isSource(source)) {
    return source
  }
  const host = hostOf(request.header('referer') ?? '')
  const isOwnSite = host === hostOf(env.get('APP_URL'))
  const known =
    matching(HOSTS, host) ?? matching(APPS, request.header('user-agent') ?? '') ?? 'direct'
  return known === 'direct' && host && !isOwnSite ? 'other' : known
}
