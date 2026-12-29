import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import Url from '#models/url'
import { getAdminStats, type AdminStats } from '#services/admin_stats'
import { getClickStats } from '#services/click_stats'
import { listUrls, readListOptions } from '#services/url_list'
import { getReportedLinks } from '#services/reports'
import { getUptime, uptimeEnabled } from '#services/uptime'
import { connectedApps } from '../utils/connected_apps.js'
import { shortLabel } from '../utils/app_url.js'

const PER_PAGE = 20

const describeUptime = (uptime: number | null): { value: string; note: string } => {
  if (uptime !== null) {
    const value = uptime.toLocaleString('fr', { maximumFractionDigits: 2 })
    return { value: `${value} %`, note: 'Sur 30 jours, par UptimeRobot' }
  }
  return {
    value: '—',
    note: uptimeEnabled ? 'Mesure indisponible pour le moment' : 'UptimeRobot n’est pas branché',
  }
}

const describeReturns = ({
  returned,
  total,
  percent,
}: AdminStats['returns']): { value: string; note: string } => {
  if (percent === null) {
    return { value: '—', note: 'Premier résultat 14 jours après une inscription' }
  }
  return {
    value: `${percent} %`,
    note: `${returned} sur ${total}, 7 à 14 jours après l'inscription`,
  }
}

export default class AdminController {
  // Chiffres du site et liste de tous les liens, avec une recherche
  async index({ request, view }: HttpContext) {
    const options = readListOptions(request)
    const { urls, pagination } = await listUrls(Url.query().preload('user'), options, {
      path: '/admin',
      perPage: PER_PAGE,
      withEmail: true,
    })
    const [stats, clicks, uptime, reported] = await Promise.all([
      getAdminStats(),
      getClickStats(urls.map((url) => url.id)),
      getUptime(),
      getReportedLinks(),
    ])
    const reportedLinks = []
    for (const { url, reports } of reported) {
      reportedLinks.push({
        id: url.id,
        label: shortLabel(url.shortUrl),
        shortUrl: url.shortUrl,
        originalUrl: url.originalUrl,
        owner: url.user?.email ?? 'une personne sans compte',
        blocked: url.blockedAt !== null,
        reports,
      })
    }

    return view.render('pages/admin', {
      stats,
      reportedLinks,
      connectedApps,
      uptime: describeUptime(uptime),
      returns: describeReturns(stats.returns),
      search: options.search,
      pagination,
      urls: urls.map((url) => ({
        id: url.id,
        label: shortLabel(url.shortUrl),
        shortUrl: url.shortUrl,
        title: url.title,
        originalUrl: url.originalUrl,
        email: url.user?.email ?? null,
        isQr: url.isQr,
        blocked: url.blockedAt !== null,
        createdAt: url.createdAt.setLocale('fr').toFormat('d LLL yyyy'),
        visits: clicks.get(url.id)!.total,
        scans: clicks.get(url.id)!.scans,
      })),
    })
  }

  // Le lien n'ouvre plus son site, mais son code reste pris
  async block({ params, response }: HttpContext) {
    const url = await Url.findOrFail(params.id)
    await url.merge({ blockedAt: url.blockedAt ?? DateTime.now() }).save()
    return response.json({ message: 'Lien bloqué' })
  }

  async unblock({ params, response }: HttpContext) {
    const url = await Url.findOrFail(params.id)
    await url.merge({ blockedAt: null }).save()
    return response.json({ message: 'Lien débloqué' })
  }
}
