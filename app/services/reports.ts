import LinkReport from '#models/link_report'
import type Url from '#models/url'
import { isOwnSite } from '../utils/app_url.js'
import { REASONS } from '../utils/report_reasons.js'

const MAX_REPORTS = 200

// Trouve le code dans « barthely…/abc », « https://barthely…/abc?qr » ou juste « abc »
export const readShortCode = (text: string): string | null => {
  if (!text.includes('/')) {
    return text
  }
  let address = text
  if (!/^https?:\/\//i.test(text)) {
    address = `https://${text}`
  }
  if (!isOwnSite(address)) {
    return null
  }
  const code = new URL(address).pathname.split('/')[1]
  if (!code) {
    return null
  }
  return code
}

export interface ReportedLink {
  url: Url
  reports: { reason: string; details: string | null; email: string | null; date: string }[]
}

// Les signalements, rangés par lien. Le lien signalé le plus récemment est en premier.
export const getReportedLinks = async (): Promise<ReportedLink[]> => {
  const reports = await LinkReport.query()
    .preload('url', (query) => query.preload('user'))
    .orderBy('id', 'desc')
    .limit(MAX_REPORTS)

  const links = new Map<number, ReportedLink>()
  for (const report of reports) {
    let link = links.get(report.urlId)
    if (!link) {
      link = { url: report.url, reports: [] }
      links.set(report.urlId, link)
    }
    link.reports.push({
      reason: REASONS[report.reason],
      details: report.details,
      email: report.email,
      date: report.createdAt.setLocale('fr').toFormat('d LLL yyyy'),
    })
  }
  return [...links.values()]
}
