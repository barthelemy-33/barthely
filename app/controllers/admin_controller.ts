import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import Url from '#models/url'

export default class AdminController {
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
