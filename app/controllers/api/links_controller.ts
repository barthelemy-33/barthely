import type { HttpContext } from '@adonisjs/core/http'
import Url from '#models/url'
import { getClickStats } from '#services/click_stats'
import { createLink, deleteLink, serializeLink, updateLink } from '#services/links'
import { listUrls, readListOptions } from '#services/url_list'
import { apiCreateLinkValidator, apiUpdateLinkValidator } from '#validators/url'

const LINKS_PER_PAGE = 20

export default class ApiLinksController {
  async index({ request, auth }: HttpContext) {
    const options = readListOptions(request)
    const query = Url.query().where('userId', auth.user!.id)
    const { urls, pagination } = await listUrls(query, options, {
      path: request.url(),
      perPage: LINKS_PER_PAGE,
    })
    const { page, lastPage, total } = pagination
    return {
      // Après la dernière page : une liste vide, pour qu'un programme sache s'arrêter
      data: page === options.page ? urls.map(serializeLink) : [],
      meta: { page: options.page, lastPage, total, perPage: LINKS_PER_PAGE },
    }
  }

  async store({ request, response, auth }: HttpContext) {
    const data = await request.validateUsing(apiCreateLinkValidator)
    const { url, error } = await createLink({ ...data, userId: auth.user!.id })
    if (error) {
      return response.status(error.status).json({ message: error.message })
    }
    return response.created({ data: serializeLink(url) })
  }

  async show(ctx: HttpContext) {
    const url = await this.findOwn(ctx)
    return url && { data: serializeLink(url) }
  }

  async update(ctx: HttpContext) {
    const url = await this.findOwn(ctx)
    if (!url) {
      return
    }
    const changes = await ctx.request.validateUsing(apiUpdateLinkValidator, {
      meta: { currentCode: url.shortUrl, currentUrl: url.originalUrl },
    })
    const { error } = await updateLink(url, changes)
    if (error) {
      return ctx.response.status(error.status).json({ message: error.message })
    }
    return { data: serializeLink(url) }
  }

  async destroy(ctx: HttpContext) {
    const url = await this.findOwn(ctx)
    if (!url) {
      return
    }
    const { error } = await deleteLink(url)
    if (error) {
      return ctx.response.status(error.status).json({ message: error.message })
    }
    return ctx.response.noContent()
  }

  // Visites au total et pour chacun des 30 derniers jours
  async stats(ctx: HttpContext) {
    const url = await this.findOwn(ctx)
    if (!url) {
      return
    }
    const statsByUrl = await getClickStats([url.id])
    const stats = statsByUrl.get(url.id)!
    return {
      data: {
        total: stats.total,
        scans: stats.scans,
        last30Days: stats.recent,
        days: stats.days.map(({ date, clicks }) => ({ date, clicks })),
      },
    }
  }

  // Le lien d'un autre répond comme un lien absent, pour ne pas révéler qu'il existe
  private async findOwn({ params, response, auth }: HttpContext): Promise<Url | null> {
    const url = await Url.query().where('id', params.id).where('userId', auth.user!.id).first()
    if (!url) {
      response.notFound({ message: "Ce lien n'existe pas" })
    }
    return url
  }
}
