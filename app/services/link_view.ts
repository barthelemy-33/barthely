import type Url from '#models/url'
import { TIME_ZONE } from '#models/url'
import { getClickStats } from '#services/click_stats'
import { renderQrCode, styleOf } from '#services/qr_code'
import { isWhatsappUrl } from '../utils/whatsapp.js'
import { appUrl, qrUrl, shortLabel } from '../utils/app_url.js'

// Page de détails d'un lien ou d'un QR code
export const detailsPath = (url: Url): string => `/${url.isQr ? 'qr-codes' : 'links'}/${url.id}`

// Lien WhatsApp : il a aussi un QR code, qui ouvre la même discussion
const isWhatsapp = (url: Url): boolean => !url.isQr && isWhatsappUrl(url.originalUrl)

const qrCodeOf = (url: Url) => {
  if (url.isQr || isWhatsapp(url)) {
    return renderQrCode(qrUrl(url.shortUrl), styleOf(url))
  }
  return null
}

// Prépare des liens et des QR codes pour les pages du compte
export const presentLinks = async (urls: Url[]) => {
  const stats = await getClickStats(urls.map((url) => url.id))
  return urls.map((url) => ({
    id: url.id,
    detailsPath: detailsPath(url),
    isQr: url.isQr,
    originalUrl: url.originalUrl,
    title: url.title,
    tags: url.tags,
    name: url.title ?? new URL(url.originalUrl).host.replace(/^www\./, ''),
    shortUrl: url.shortUrl,
    fullShortUrl: appUrl(url.shortUrl),
    label: shortLabel(url.shortUrl),
    blocked: url.blockedAt !== null,
    isProtected: url.password !== null,
    isExpired: url.isExpired,
    expiresOn: url.expiresOn?.toISODate() ?? '',
    expiresLabel: url.expiresOn?.setLocale('fr').toFormat('d LLL yyyy'),
    createdAtLabel: url.createdAt
      .setZone(TIME_ZONE)
      .setLocale('fr')
      .toFormat("d LLL yyyy 'à' HH:mm"),
    createdLabel: url.createdAt.setZone(TIME_ZONE).setLocale('fr').toFormat('d LLL yyyy'),
    isWhatsapp: isWhatsapp(url),
    qrCode: qrCodeOf(url),
    visits: stats.get(url.id)!.total,
    scans: stats.get(url.id)!.scans,
  }))
}
