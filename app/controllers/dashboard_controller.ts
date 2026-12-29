import type { HttpContext } from '@adonisjs/core/http'
import Url from '#models/url'
import { presentLinks } from '#services/link_view'
import { listUrls, readListOptions, SORTS } from '#services/url_list'
import { getUserSummary } from '#services/user_summary'

const LINKS_PER_PAGE = 10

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
