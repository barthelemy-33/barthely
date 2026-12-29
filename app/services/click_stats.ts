import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import type { Device, Source } from '../utils/visit_origin.js'

export const STATS_DAYS = 30

type DayClicks = { date: string; label: string; clicks: number; height: number }
export type ClickStats = { total: number; scans: number; recent: number; days: DayClicks[] }

// Ajoute une visite au compteur du jour (jours en heure UTC).
// Un scan de QR code est une visite, comptée aussi dans « scans ».
// Une seule requête : tout est compté ou rien, même avec deux visites au même moment.
export const recordClick = async (
  urlId: number,
  { source = 'direct', device = 'desktop' }: { source?: Source; device?: Device } = {}
) => {
  await db.rawQuery(
    `WITH visit AS (
       INSERT INTO url_clicks (url_id, day, clicks, scans) VALUES (:urlId, :day, 1, :scans)
       ON CONFLICT (url_id, day) DO UPDATE SET
         clicks = url_clicks.clicks + 1,
         scans = url_clicks.scans + EXCLUDED.scans
     )
     INSERT INTO url_origins (url_id, day, kind, name, visits)
     VALUES (:urlId, :day, 'device', :device, 1), (:urlId, :day, 'source', :source, 1)
     ON CONFLICT (url_id, day, kind, name) DO UPDATE SET visits = url_origins.visits + 1`,
    { urlId, day: DateTime.utc().toISODate(), scans: source === 'qr' ? 1 : 0, device, source }
  )
}

// Les 30 derniers jours, du plus ancien à aujourd'hui
export const lastDays = (): DateTime[] => {
  const today = DateTime.utc().startOf('day')
  return Array.from({ length: STATS_DAYS }, (_, index) =>
    today.minus({ days: STATS_DAYS - 1 - index })
  )
}

// Prépare le graphique : jours sans visite compris, hauteur en % du meilleur jour
export const buildClickStats = (
  totals: { total: number; scans: number },
  clicksOn: (date: string) => number
): ClickStats => {
  const dates = lastDays()
  const clicks = dates.map((day) => clicksOn(day.toISODate()!))
  const max = Math.max(...clicks)
  return {
    ...totals,
    recent: clicks.reduce((sum, value) => sum + value, 0),
    days: dates.map((day, index) => ({
      date: day.toISODate()!,
      label: day.setLocale('fr').toFormat('d LLL'),
      clicks: clicks[index],
      height: max > 0 ? Math.round((clicks[index] / max) * 100) : 0,
    })),
  }
}

// Total et visites des 30 derniers jours pour chaque lien
export const getClickStats = async (urlIds: number[]): Promise<Map<number, ClickStats>> => {
  const totals = await db
    .from('url_clicks')
    .whereIn('url_id', urlIds)
    .groupBy('url_id')
    .select('url_id')
    .sum('clicks as total')
    .sum('scans as scans')
  const rows = await db
    .from('url_clicks')
    .whereIn('url_id', urlIds)
    .where('day', '>=', lastDays()[0].toISODate()!)
    .select('url_id', 'clicks', db.raw(`to_char(day, 'YYYY-MM-DD') as date`))

  const totalByUrl = new Map(
    totals.map((row) => [row.url_id, { total: Number(row.total), scans: Number(row.scans) }])
  )
  const clicksByDay = new Map(rows.map((row) => [`${row.url_id} ${row.date}`, row.clicks]))

  return new Map(
    urlIds.map((id) => [
      id,
      buildClickStats(
        totalByUrl.get(id) ?? { total: 0, scans: 0 },
        (date) => clicksByDay.get(`${id} ${date}`) ?? 0
      ),
    ])
  )
}
