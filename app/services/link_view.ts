import type Url from '#models/url'
import { getClickStats } from '#services/click_stats'
import { renderQrCode } from '#services/qr_code'
import { appUrl, qrUrl, shortLabel } from '../utils/app_url.js'

// Prépare des liens et des QR codes pour les pages du compte
export const presentLinks = async (urls: Url[]) => {
  const stats = await getClickStats(urls.map((url) => url.id))
  return urls.map((url) => ({
    id: url.id,
    isQr: url.isQr,
    originalUrl: url.originalUrl,
    host: new URL(url.originalUrl).host.replace(/^www\./, ''),
    shortUrl: url.shortUrl,
    fullShortUrl: appUrl(url.shortUrl),
    label: shortLabel(url.shortUrl),
    blocked: url.blockedAt !== null,
    isProtected: url.password !== null,
    isExpired: url.isExpired,
    expiresOn: url.expiresOn?.toISODate() ?? '',
    expiresLabel: url.expiresOn?.setLocale('fr').toFormat('d LLL yyyy'),
    createdLabel: url.createdAt.setLocale('fr').toFormat('d LLL yyyy'),
    qrCode: url.isQr
      ? renderQrCode(qrUrl(url.shortUrl), {
          color: url.qrColor,
          background: url.qrBackground,
          logo: url.qrLogo,
        })
      : null,
    visits: stats.get(url.id)!.total,
    scans: stats.get(url.id)!.scans,
  }))
}
