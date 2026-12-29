import type { HttpContext } from '@adonisjs/core/http'
import Url from '#models/url'
import { getAnalytics, PERIODS } from '#services/analytics'
import { presentLinks } from '#services/link_view'
import { listUrls, readListOptions, SORTS } from '#services/url_list'
import { getUserSummary } from '#services/user_summary'

const LINKS_PER_PAGE = 10
const KINDS = { tout: 'Tout', liens: 'Liens', qr: 'QR codes' }

// Pages du compte
export default class DashboardController {
  async home({ view, auth }: HttpContext) {
    const user = auth.user!
    const latest = await Url.query().where('userId', user.id).orderBy('id', 'desc').limit(4)
    return view.render('pages/home', {
      firstName: (user.fullName ?? user.username).split(' ')[0],
      summary: await getUserSummary(user.id),
      latest: await presentLinks(latest),
    })
  }

  links(ctx: HttpContext) {
    return this.list(ctx, false)
  }

  qrCodes(ctx: HttpContext) {
    return this.list(ctx, true)
  }

  // « jours », « type » et « lien » viennent de l'adresse. Une valeur invalide est ignorée.
  async analytics({ request, view, auth }: HttpContext) {
    const userId = auth.user!.id
    const { jours, type, lien } = request.qs()
    const days = PERIODS.find((period) => String(period) === jours) ?? 30
    const kind = type === 'liens' || type === 'qr' ? type : 'tout'

    const link =
      typeof lien === 'string' && /^\d{1,9}$/.test(lien)
        ? await Url.query().where('id', lien).where('userId', userId).first()
        : null
    const [presented] = link ? await presentLinks([link]) : [null]

    const stats = await getAnalytics({
      userId,
      days,
      isQr: link || kind === 'tout' ? undefined : kind === 'qr',
      urlId: link?.id,
    })
    // Changer la période garde le type ou le lien choisi, et inversement
    const periodSuffix = link ? `&lien=${link.id}` : `&type=${kind}`
    const choices = [
      {
        label: 'Période',
        items: PERIODS.map((period) => ({
          label: `${period} jours`,
          href: `/analytics?jours=${period}${periodSuffix}`,
          active: period === days,
        })),
      },
    ]
    if (!link) {
      choices.push({
        label: 'Type',
        items: Object.entries(KINDS).map(([id, label]) => ({
          label,
          href: `/analytics?jours=${days}&type=${id}`,
          active: id === kind,
        })),
      })
    }

    return view.render('pages/analytics', { link: presented, days, choices, stats })
  }

  // Liens et QR codes ont la même page, mais ne sont jamais mélangés
  private async list({ request, view, auth }: HttpContext, isQr: boolean) {
    const options = readListOptions(request)
    const path = isQr ? '/qr-codes' : '/links'
    const query = Url.query().where('userId', auth.user!.id).where('isQr', isQr)
    const { urls, pagination } = await listUrls(query, options, { path, perPage: LINKS_PER_PAGE })

    return view.render('pages/link_list', {
      heading: isQr ? 'QR codes' : 'Liens',
      isQr,
      path,
      urls: await presentLinks(urls),
      pagination,
      sorts: SORTS,
      ...options,
    })
  }
}
