import type { HttpContext } from '@adonisjs/core/http'
import LinkReport from '#models/link_report'
import Url from '#models/url'
import { readShortCode } from '#services/reports'
import { reportValidator } from '#validators/report'
import { REASONS } from '../utils/report_reasons.js'

export default class ReportsController {
  async create({ request, view }: HttpContext) {
    const { lien } = request.qs()
    let link = ''
    if (typeof lien === 'string') {
      link = lien
    }
    return view.render('pages/report', { reasons: REASONS, link })
  }

  // Accessible sans compte : la victime d'une arnaque n'en a souvent pas
  async store({ request, response }: HttpContext) {
    const { link, reason, details, email } = await request.validateUsing(reportValidator)

    const code = readShortCode(link)
    if (!code) {
      return response.unprocessableEntity({ message: "Ce n'est pas un lien de Barthely" })
    }
    const url = await Url.findBy('shortUrl', code)
    if (!url) {
      return response.notFound({ message: "Ce lien n'existe pas, ou il a déjà été supprimé" })
    }
    await LinkReport.create({ urlId: url.id, reason, details, email })
    return response.created({ message: 'Merci, ton signalement est bien arrivé' })
  }

  // Classer : les signalements du lien sont supprimés, avec les emails
  async destroy({ params, response }: HttpContext) {
    await LinkReport.query().where('urlId', params.id).delete()
    return response.json({ message: 'Signalement classé' })
  }
}
