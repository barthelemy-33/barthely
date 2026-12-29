import type { HttpContext } from '@adonisjs/core/http'
import hash from '@adonisjs/core/services/hash'
import { linkPasswordLimiter } from '#start/limiter'
import { appUrl, qrUrl, shortLabel } from '../utils/app_url.js'
import { isWhatsappUrl, readPhone, whatsappUrl } from '../utils/whatsapp.js'
import {
  createUrlValidator,
  createWhatsappValidator,
  isTooLong,
  updateUrlValidator,
} from '#validators/url'
import QRCode from 'qrcode'
import Url from '#models/url'
import { createLink, deleteLink, updateLink, type NewLink } from '#services/links'
import { rememberGuestLink } from '#services/guest_links'
import { recordClick } from '#services/click_stats'
import { detailsPath } from '#services/link_view'
import { isHumanVisit } from '../utils/is_human_visit.js'
import { deviceOf, sourceOf } from '../utils/visit_origin.js'

// 512 px : assez grand pour être téléchargé et imprimé
const QR_OPTIONS = { width: 512, margin: 2 }

export default class UrlsController {
  // Accessible sans compte : le lien n'a alors pas de propriétaire
  async store(ctx: HttpContext) {
    const { shortUrl: shortCode, ...data } = await ctx.request.validateUsing(createUrlValidator)
    return this.create({ ...data, shortCode }, ctx)
  }

  // Lien qui ouvre une discussion WhatsApp, avec son QR code
  async storeWhatsapp(ctx: HttpContext) {
    const { request, response, auth } = ctx
    const data = await request.validateUsing(createWhatsappValidator)

    const phone = readPhone(data.phone)
    if (!phone) {
      return response.unprocessableEntity({
        message:
          'Numéro incorrect. Écris-le comme 0812345678 ou +243812345678. Pour un autre pays, commence par « + ».',
      })
    }
    const originalUrl = whatsappUrl(phone, data.message ?? '')
    if (isTooLong(originalUrl)) {
      return response.unprocessableEntity({
        message:
          'Ce message est trop long : raccourcis-le, les emojis et les accents comptent plus',
      })
    }
    let title = data.title
    if (!title && auth.user) {
      title = `WhatsApp +${phone}`
    }
    return this.create({ originalUrl, shortCode: data.shortUrl, title }, ctx)
  }

  private async create(
    data: Omit<NewLink, 'userId'>,
    { response, auth, session }: HttpContext
  ): Promise<void> {
    const user = auth.user
    const { url, error } = await createLink({ ...data, userId: user?.id ?? null })
    if (error) {
      return response.status(error.status).json({ message: error.message })
    }
    if (!user) {
      rememberGuestLink(session, url)
    }
    const shortCode = url.shortUrl
    const shortUrl = appUrl(shortCode)
    const isWhatsapp = isWhatsappUrl(url.originalUrl)
    // Un lien ordinaire n'a pas de QR code : il se crée à part
    let qrCode = null
    if (url.isQr || isWhatsapp) {
      qrCode = await QRCode.toDataURL(qrUrl(shortCode), QR_OPTIONS)
    }
    return response.json({
      shortUrl,
      label: shortLabel(shortCode),
      qrCode,
      isWhatsapp: isWhatsapp && !url.isQr,
      detailsPath: user ? detailsPath(url) : null,
    })
  }

  // la fonction va rediriger vers le vrai url

  async redirect(ctx: HttpContext) {
    const url = await this.findOpenUrl(ctx)
    if (!url) {
      return
    }
    if (url.password) {
      return ctx.view.render('pages/link_password', { source: sourceOf(ctx.request) })
    }
    return this.visit(url, ctx)
  }

  // Vérifie le mot de passe d'un lien protégé avant de rediriger

  async unlock(ctx: HttpContext) {
    const { request, response, view } = ctx
    const url = await this.findOpenUrl(ctx)
    if (!url) {
      return
    }

    if (url.password) {
      const refuse = async (status: number, error: string) =>
        response
          .status(status)
          .send(await view.render('pages/link_password', { error, source: sourceOf(request) }))

      const key = `link_${url.id}_${request.ip()}`
      // Compté avant la vérification : des essais envoyés en même temps ne passent pas la limite
      const attempts = await linkPasswordLimiter.increment(key)
      if (attempts.consumed > attempts.limit) {
        return refuse(429, 'Trop de tentatives, réessaie dans 15 minutes')
      }
      const password = request.input('password')
      if (typeof password !== 'string' || !(await hash.verify(url.password, password))) {
        return refuse(422, 'Mot de passe incorrect')
      }
      await linkPasswordLimiter.delete(key)
    }
    return this.visit(url, ctx)
  }

  // Cherche un lien utilisable ; sinon répond avec la page qui explique pourquoi

  private async findOpenUrl({ params, response, view }: HttpContext): Promise<Url | null> {
    // Sinon le navigateur garde la page « expiré » (410) et la remontre même si la date a changé
    response.header('Cache-Control', 'no-store')

    const url = await Url.findBy('shortUrl', params.code)
    if (!url) {
      const page = await view.render('pages/link_unavailable', {
        icon: 'search',
        heading: "Ce lien n'existe pas",
        message: "Vérifie l'adresse : elle est peut-être mal écrite, ou le lien a été supprimé.",
      })
      response.status(404).send(page)
      return null
    }
    if (url.blockedAt) {
      const page = await view.render('pages/link_unavailable', {
        icon: 'lock',
        heading: 'Ce lien a été désactivé',
        message:
          "Il a été bloqué par l'équipe de Barthely, car il pouvait être dangereux. C'est une erreur ? Écris-nous depuis la page Contact.",
      })
      response.status(410).send(page)
      return null
    }
    if (url.isExpired) {
      const page = await view.render('pages/link_unavailable', {
        icon: 'calendar',
        heading: 'Ce lien a expiré',
        message: "La personne qui l'a créé avait choisi une date de fin, et elle est passée.",
      })
      response.status(410).send(page)
      return null
    }
    return url
  }

  // Compte la visite et ouvre le site

  private async visit(url: Url, { request, response, logger }: HttpContext) {
    if (isHumanVisit(request)) {
      // Un problème de statistiques ne doit jamais empêcher le lien de s'ouvrir
      const origin = {
        source: sourceOf(request),
        device: deviceOf(request.header('user-agent') ?? ''),
      }
      await recordClick(url.id, origin).catch((err) => logger.error({ err }, 'Visite non comptée'))
    }
    return response.redirect(url.originalUrl)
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
    const { shortUrl: shortCode, ...changes } = await request.validateUsing(updateUrlValidator, {
      meta: { currentCode: url.shortUrl, currentUrl: url.originalUrl },
    })
    const { error } = await updateLink(url, { ...changes, shortCode })
    if (error) {
      return response.status(error.status).json({ message: error.message })
    }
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

    const { error } = await deleteLink(url)
    if (error) {
      return response.status(error.status).json({ message: error.message })
    }
    return response.json('Lien supprimé avec succès')
  }

  // Controlleur pour la route d'admin
  async adminIndex({ response }: HttpContext) {
    const allLink = await Url.all()
    return response.json({ allLink })
  }
}
