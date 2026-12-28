import db from '@adonisjs/lucid/services/db'
import { buildClickStats, lastDays, type ClickStats } from '#services/click_stats'

type Total = { total: number; recent: number }
type DayActivity = {
  label: string
  users: number
  links: number
  qrCodes: number
  clicks: number
  scans: number
}

export interface AdminStats {
  users: Total
  googleUsers: number
  links: Total
  qrCodes: Total
  clicks: Total
  scans: Total
  visits: ClickStats
  // Jours où il s'est passé quelque chose, du plus récent au plus ancien
  activity: DayActivity[]
}

// Les dates sont lues en heure UTC, comme les compteurs de visites
const day = (column: string) =>
  db.raw(`to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD') as date`)

const sum = (rows: Record<string, unknown>[], key: string): number =>
  rows.reduce((total, row) => total + Number(row[key]), 0)

// Chiffres de tout le site. Chaque requête donne une ligne par jour.
export const getAdminStats = async (): Promise<AdminStats> => {
  const [users, urls, clicks, google] = await Promise.all([
    db.from('users').select(day('created_at')).count('* as users').groupBy('date'),
    db
      .from('urls')
      .select(day('created_at'))
      .select(db.raw('count(*) filter (where not is_qr) as links'))
      .select(db.raw('count(*) filter (where is_qr) as qr_codes'))
      .groupBy('date'),
    db
      .from('url_clicks')
      .select(db.raw(`to_char(day, 'YYYY-MM-DD') as date`))
      .select(db.raw('sum(clicks - scans) as clicks'))
      .select(db.raw('sum(scans) as scans'))
      .groupBy('date'),
    db.from('users').whereNotNull('google_id').count('* as total').first(),
  ])

  const days = lastDays()
  const firstDay = days[0].toISODate()!
  const total = (rows: Record<string, unknown>[], key: string): Total => ({
    total: sum(rows, key),
    recent: sum(
      rows.filter((row) => String(row.date) >= firstDay),
      key
    ),
  })
  const on = (rows: Record<string, unknown>[], date: string, key: string): number =>
    Number(rows.find((row) => row.date === date)?.[key] ?? 0)

  const activity = days
    .map((date) => {
      const iso = date.toISODate()!
      return {
        label: date.setLocale('fr').toFormat('d LLL yyyy'),
        users: on(users, iso, 'users'),
        links: on(urls, iso, 'links'),
        qrCodes: on(urls, iso, 'qr_codes'),
        clicks: on(clicks, iso, 'clicks'),
        scans: on(clicks, iso, 'scans'),
      }
    })
    .filter((row) => row.users + row.links + row.qrCodes + row.clicks + row.scans > 0)
    .reverse()

  const clicksTotal = total(clicks, 'clicks')
  const scansTotal = total(clicks, 'scans')
  return {
    users: total(users, 'users'),
    googleUsers: Number(google?.total ?? 0),
    links: total(urls, 'links'),
    qrCodes: total(urls, 'qr_codes'),
    clicks: clicksTotal,
    scans: scansTotal,
    visits: buildClickStats(
      { total: clicksTotal.total + scansTotal.total, scans: scansTotal.total },
      (date) => on(clicks, date, 'clicks') + on(clicks, date, 'scans')
    ),
    activity,
  }
}
