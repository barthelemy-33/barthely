import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { DEVICES, SOURCES } from '../utils/visit_origin.js'

export const PERIODS = [7, 30, 90]

export interface AnalyticsFilter {
  userId: number
  days: number
  isQr?: boolean
  urlId?: number
}

type Day = { label: string; clicks: number; scans: number }
type TopLink = {
  id: number
  code: string
  title: string | null
  isQr: boolean
  total: number
  width: number
}

// Évolution en % ; null s'il n'y avait rien à comparer
const change = (current: number, previous: number): number | null =>
  previous > 0 ? Math.round(((current - previous) / previous) * 100) : null

// Part de chaque appareil ou de chaque source, de la plus grande à la plus petite
const breakdown = (rows: { name: string; visits: number }[], labels: Record<string, string>) => {
  const known = rows.filter(({ name }) => Object.hasOwn(labels, name))
  const total = known.reduce((sum, { visits }) => sum + visits, 0)
  return known.map(({ name, visits }) => ({
    label: labels[name],
    visits,
    percent: Math.round((visits / total) * 100),
  }))
}

// Visites d'une période, comparées à la période d'avant. Un scan n'est pas compté comme clic.
export const getAnalytics = async ({ userId, days, isQr, urlId }: AnalyticsFilter) => {
  const today = DateTime.utc().startOf('day')
  const start = today.minus({ days: days - 1 })
  const previousStart = start.minus({ days })

  const visits = (since: DateTime, table = 'url_clicks') => {
    const query = db
      .from(table)
      .join('urls', 'urls.id', `${table}.url_id`)
      .where('urls.user_id', userId)
      .where('day', '>=', since.toISODate()!)
    if (isQr !== undefined) {
      query.where('is_qr', isQr)
    }
    if (urlId) {
      query.where('urls.id', urlId)
    }
    return query
  }

  const rows = await visits(previousStart)
    .select(db.raw(`to_char(day, 'YYYY-MM-DD') as date`))
    .select(db.raw('sum(clicks - scans)::int as clicks'))
    .select(db.raw('sum(scans)::int as scans'))
    .groupBy('day')
  const top = await visits(start)
    .select('urls.id', 'short_url', 'title', 'is_qr')
    .select(db.raw('sum(clicks)::int as total'))
    .groupBy('urls.id')
    .orderByRaw('total desc, urls.id desc')
    .limit(5)
  const origins = await visits(start, 'url_origins')
    .select('kind', 'name')
    .select(db.raw('sum(visits)::int as visits'))
    .groupBy('kind', 'name')
    .orderByRaw('visits desc, name')

  const firstDay = start.toISODate()!
  const sum = (key: 'clicks' | 'scans', isCurrent: boolean): number =>
    rows
      .filter((row) => row.date >= firstDay === isCurrent)
      .reduce((total, row) => total + row[key], 0)
  const compare = (current: number, previous: number) => ({
    value: current,
    change: change(current, previous),
  })
  const [clicks, scans] = [sum('clicks', true), sum('scans', true)]
  const [oldClicks, oldScans] = [sum('clicks', false), sum('scans', false)]

  const originsOf = (kind: string) => origins.filter((row) => row.kind === kind)
  const devices = breakdown(originsOf('device'), DEVICES)
  const measured = devices.reduce((total, { visits: count }) => total + count, 0)

  const byDate = new Map(rows.map((row) => [row.date, row]))
  // 90 colonnes seraient trop fines sur un téléphone : on regroupe par semaine
  const step = days > 31 ? 7 : 1
  const series: Day[] = []
  for (let index = 0; index < days; index++) {
    const date = start.plus({ days: index })
    // Compté depuis la fin : la dernière semaine est toujours complète
    if (index === 0 || (days - index) % step === 0) {
      const label = date.setLocale('fr').toFormat('d LLL')
      series.push({ label: step > 1 ? `Semaine du ${label}` : label, clicks: 0, scans: 0 })
    }
    const row = byDate.get(date.toISODate())
    series.at(-1)!.clicks += row?.clicks ?? 0
    series.at(-1)!.scans += row?.scans ?? 0
  }

  return {
    total: compare(clicks + scans, oldClicks + oldScans),
    clicks: compare(clicks, oldClicks),
    scans: compare(scans, oldScans),
    series,
    devices,
    sources: breakdown(originsOf('source'), SOURCES),
    // Visites comptées avant l'arrivée des appareils et des sources
    unknown: Math.max(0, clicks + scans - measured),
    byWeek: step > 1,
    max: Math.max(...series.map((day) => day.clicks + day.scans)),
    top: top.map((row): TopLink => ({
      id: row.id,
      code: row.short_url,
      title: row.title,
      isQr: row.is_qr,
      total: row.total,
      width: Math.round((row.total / Math.max(top[0].total, 1)) * 100),
    })),
  }
}
