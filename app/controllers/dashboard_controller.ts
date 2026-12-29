import type { HttpContext } from '@adonisjs/core/http'
import Url from '#models/url'
import { getAnalytics, PERIODS } from '#services/analytics'
import { presentLinks } from '#services/link_view'
import { getUserTags, MAX_TAGS, TAG_LENGTH } from '#services/tags'
import { listUrls, readListOptions, SORTS } from '#services/url_list'
import { getUserSummary } from '#services/user_summary'

const LINKS_PER_PAGE = 10
const KINDS = { tout: 'Tout', liens: 'Liens', qr: 'QR codes' }

const readDays = (value: unknown): number =>
  PERIODS.find((period) => String(period) === value) ?? 30

const periodChoice = (days: number, href: (period: number) => string) => ({
  label: 'Période',
  items: PERIODS.map((period) => ({
    label: `${period} jours`,
    href: href(period),
    active: period === days,
  })),
})

// Pour la fenêtre « Modifier »
const tagOptions = async (userId: number) => ({
  known: await getUserTags(userId),
  max: MAX_TAGS,
  length: TAG_LENGTH,
})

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

  linkDetails(ctx: HttpContext) {
    return this.details(ctx, false)
  }

  qrCodeDetails(ctx: HttpContext) {
    return this.details(ctx, true)
  }

  // Vue d'ensemble. « jours » et « type » viennent de l'adresse : une valeur invalide est ignorée.
  async analytics({ request, view, auth }: HttpContext) {
    const { jours, type } = request.qs()
    const days = readDays(jours)
    const kind = type === 'liens' || type === 'qr' ? type : 'tout'

    const stats = await getAnalytics({
      userId: auth.user!.id,
      days,
      isQr: kind === 'tout' ? undefined : kind === 'qr',
    })
    // Changer la période garde le type choisi, et inversement
    const choices = [
      periodChoice(days, (period) => `/analytics?jours=${period}&type=${kind}`),
      {
        label: 'Type',
        items: Object.entries(KINDS).map(([id, label]) => ({
          label,
          href: `/analytics?jours=${days}&type=${id}`,
          active: id === kind,
        })),
      },
    ]
    return view.render('pages/analytics', { days, choices, stats })
  }

  // Tout sur un seul lien ou QR code. Celui d'un autre répond « 404 ».
  private async details({ params, request, view, auth }: HttpContext, isQr: boolean) {
    const userId = auth.user!.id
    const link = await Url.query()
      .where('id', params.id)
      .where('userId', userId)
      .where('isQr', isQr)
      .firstOrFail()
    const [url] = await presentLinks([link])
    const days = readDays(request.qs().jours)

    return view.render('pages/link_details', {
      url,
      tagOptions: await tagOptions(userId),
      days,
      stats: await getAnalytics({ userId, days, urlId: link.id }),
      choices: [periodChoice(days, (period) => `${url.detailsPath}?jours=${period}#analyses`)],
    })
  }

  // Liens et QR codes ont la même page, mais ne sont jamais mélangés
  private async list({ request, view, auth }: HttpContext, isQr: boolean) {
    const options = readListOptions(request)
    const path = isQr ? '/qr-codes' : '/links'
    const userId = auth.user!.id
    const query = Url.query().where('userId', userId).where('isQr', isQr)
    const { urls, pagination } = await listUrls(query, options, { path, perPage: LINKS_PER_PAGE })

    return view.render('pages/link_list', {
      tagOptions: await tagOptions(userId),
      tags: await getUserTags(userId, isQr),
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
