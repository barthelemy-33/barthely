import type { HttpContext } from '@adonisjs/core/http'
import { generateShortCode } from '../utils/short_code.js'
import { addUrl, getUrl } from '#services/urls_store'

export default class UrlsController {
  async store({ request, response }: HttpContext) {
    const originalUl = request.input('originalUrl')
    const shortCode = generateShortCode(6)
    addUrl(shortCode, originalUl)
    return response.json({ shortCode })
  }

  // la fonction va rediriger vers le vrai url

  async redirect({ params, response }: HttpContext) {
    const originalCode = params.code
    const realUrl = getUrl(originalCode)
    if (realUrl) {
      return response.redirect(realUrl)
    } else {
      return response.notFound({ message: '404' })
    }
  }
}
