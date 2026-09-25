import type { HttpContext } from '@adonisjs/core/http'
import { generateShortCode } from '../utils/short_code.js'
import { addUrl, getUrl, getAllUrls } from '#services/urls_store'
import QRCode from 'qrcode'

export default class UrlsController {
  async store({ request, response }: HttpContext) {
    const originalUl = request.input('originalUrl')
    const shortCode = generateShortCode(6)
    const shortUrl = `http://localhost:3333/${shortCode}`
    const qrCode = await QRCode.toDataURL(shortUrl)
    addUrl(shortCode, originalUl)
    return response.json({ shortUrl, qrCode })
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

  async index({ response }: HttpContext) {
    const allLink = getAllUrls()
    const realAllLink = Object.fromEntries(allLink)
    return response.json({ realAllLink })
  }
}
