import type { HttpContext } from '@adonisjs/core/http'
import { generateShortCode } from '../utils/short_code.js'
import QRCode from 'qrcode'
import Url from '#models/url'
import string from '@adonisjs/core/helpers/string'
import { DateTime } from 'luxon'
import User from '#models/user'

export default class UrlsController {
  async store({ request, response, auth }: HttpContext) {
    const originalUl = request.input('originalUrl')
    const custumShortCode = request.input('shortUrl')
    const user = auth.user!

    let shortCode: string
    if (custumShortCode) {
      const existingCode = await Url.findBy('shortUrl', custumShortCode)
      if (existingCode) {
        return response.badRequest({ message: 'Ce lien existe déjà utilisé' })
      } else {
        shortCode = custumShortCode
      }
    } else {
      shortCode = generateShortCode(6)
    }

    const shortUrl = `http://localhost:3333/${shortCode}`
    const qrCode = await QRCode.toDataURL(shortUrl)
    await Url.create({ shortUrl: shortCode, originalUrl: originalUl, userId: user.id })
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

  async index({ response, auth }: HttpContext) {
    const user = auth.user!
    const allLink = await Url.query().where('userId', user.id)
    return response.json({ allLink })
  }

  // Foncton qui va modifier une url

  async update({ params, request, response, auth }: HttpContext) {
    const id = params.id
    const url = await Url.find(id)

    if (!url) {
      return response.notFound({ message: '404' })
    }

    const user = auth.user!
    if (url.userId !== user.id) {
      return response.forbidden({ message: 'Ce lien ne vous appartient pas' })
    }
    const newOriginalUlr = request.input('originalUrl')
    const newShortCode = request.input('shortUrl')

    if (newOriginalUlr) {
      url.originalUrl = newOriginalUlr
    }

    if (newShortCode) {
      url.shortUrl = newShortCode
    }

    await url.save()
    return response.json(url)
  }

  // Fonction qui va supprimer un Url

  async destroy({ params, response, auth }: HttpContext) {
    const id = params.id
    const url = await Url.find(id)

    if (!url) {
      return response.notFound({ message: '404' })
    }

    const user = auth.user!
    if (url.userId !== user.id) {
      return response.forbidden({ message: 'Ce lien ne vous appartient pas' })
    }

    await url.delete()
    return response.json('Lien supprimé avec succès')
  }

  // Fonction qui va permettrer d'afficher le vue dans gotoList

  async goToUrl({ view, auth }: HttpContext) {
    const user = auth.user!
    const urls = await Url.query().where('userId', user.id)

    const urlsWithQrCode = await Promise.all(
      urls.map(async (url) => {
        const shortUrl = `http://localhost:3333/${url.shortUrl}`
        const qrCode = await QRCode.toDataURL(shortUrl)
        return {
          id: url.id,
          originalUrl: url.originalUrl,
          shortUrl: url.shortUrl,
          fullShortUrl: shortUrl,
          qrCode: qrCode,
        }
      })
    )

    return view.render('pages/go_to_url', { urls: urlsWithQrCode })
  }

  // Controlleur pour la route d'admin
  async adminIndex({ response }: HttpContext) {
    const allLink = await Url.all()
    return response.json({ allLink })
  }

  // Controlleur pour la route qui modifie le mot de passe

  async forgotPassword({ request, response }: HttpContext) {
    const email = request.input('email')
    const user = await User.findBy('email', email)

    if (!user) {
      return response.notFound({ message: 'Aucun compte avec cet email' })
    }

    const token = string.generateRandom(32)
    user.resetToken = token
    user.resetTokenExpiresAt = DateTime.now().plus({ hours: 1 })
    await user.save()

    const resetLink = `http://localhost:3333/reset-password?token=${token}`
    console.log('Lien de réinitialisation :', resetLink)

    return response.json({
      message: 'Un lien de réinitialisation a été généré (voir la console du serveur)',
    })
  }
}
