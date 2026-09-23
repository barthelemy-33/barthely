import type { HttpContext } from '@adonisjs/core/http'
import { generateShortCode } from '../utils/short_code.js'
import { addUrl } from '#services/urls_store'

export default class UrlsController {
  async store({ request, response }: HttpContext) {
    const originalUl = request.input('originalUrl')
    const shortCode = generateShortCode(6)
    addUrl(shortCode, originalUl)
    return response.json({ shortCode })
  }
}
