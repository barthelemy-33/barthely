import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import Url from '#models/url'
import { getAdminStats } from '#services/admin_stats'
import { getClickStats } from '#services/click_stats'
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

export default class AdminController {
  // Chiffres du site et liste de tous les liens, avec une recherche
  async index({ request, view }: HttpContext) {
    const search = String(request.input('q') ?? '').trim()
    const page = Math.max(1, Math.min(Number.parseInt(request.input('page')) || 1, 100_000))

    const query = Url.query().preload('user').orderBy('id', 'desc')
    if (search) {
      // % et _ sont des jokers en SQL : on les cherche comme du texte
      const text = `%${search.replace(/[\\%_]/g, '\\$&')}%`
      query.where((group) => {
        group
          .whereILike('shortUrl', text)
          .orWhereILike('originalUrl', text)
          .orWhereHas('user', (user) => user.whereILike('email', text))
      })
    }
    const urls = await query.paginate(page, PER_PAGE)
    const [stats, clicks, uptime] = await Promise.all([
      getAdminStats(),
      getClickStats(urls.all().map((url) => url.id)),
      getUptime(),
    ])

    return view.render('pages/admin', {
      stats,
      connectedApps,
      uptime: describeUptime(uptime),
      search,
      pagination: { page, lastPage: urls.lastPage, total: urls.total },
      urls: urls.all().map((url) => ({
        id: url.id,
        label: shortLabel(url.shortUrl),
        shortUrl: url.shortUrl,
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
