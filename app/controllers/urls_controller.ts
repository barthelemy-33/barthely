import type { HttpContext } from '@adonisjs/core/http'
import { generateShortCode } from '../utils/short_code.js'
import QRCode from 'qrcode'
import Url from '#models/url'

export default class UrlsController {
  async store({ request, response }: HttpContext) {
    const originalUl = request.input('originalUrl')
    const shortCode = generateShortCode(6)
    const shortUrl = `http://localhost:3333/${shortCode}`
    const qrCode = await QRCode.toDataURL(shortUrl)
    await Url.create({ shortUrl: shortCode, originalUrl: originalUl })
    return response.json({ shortUrl, qrCode })
  }

  // la fonction va rediriger vers le vrai url

  async redirect({ params, response }: HttpContext) {
    const originalCode = params.code
    const realUrl = await Url.findBy('shortUrl', originalCode)
    if (realUrl) {
      return response.redirect(realUrl.originalUrl)
    } else {
      return response.notFound({ message: '404' })
    }
  }

  async index({ response }: HttpContext) {
    const allLink = await Url.all()
    return response.json({ allLink })
  }
}
