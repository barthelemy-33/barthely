import db from '@adonisjs/lucid/services/db'
import { lastDays } from '#services/click_stats'

// Chiffres de la page d'accueil du compte
export const getUserSummary = async (userId: number) => {
  const created = await db
    .from('urls')
    .where('user_id', userId)
    .select(db.raw('count(*) filter (where not is_qr) as links'))
    .select(db.raw('count(*) filter (where is_qr) as qr_codes'))
    .first()
  const visits = await db
    .from('url_clicks')
    .join('urls', 'urls.id', 'url_clicks.url_id')
    .where('urls.user_id', userId)
    .where('day', '>=', lastDays()[0].toISODate()!)
    .select(db.raw('coalesce(sum(clicks - scans), 0) as clicks'))
    .select(db.raw('coalesce(sum(scans), 0) as scans'))
    .first()
  return {
    links: Number(created.links),
    qrCodes: Number(created.qr_codes),
    clicks: Number(visits.clicks),
    scans: Number(visits.scans),
  }
}
