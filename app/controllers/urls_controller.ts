import type { HttpContext } from '@adonisjs/core/http'
import hash from '@adonisjs/core/services/hash'
import { linkPasswordLimiter } from '#start/limiter'
import { generateShortCode } from '../utils/short_code.js'
import { appUrl, qrUrl, shortLabel } from '../utils/app_url.js'
import { createUrlValidator, updateUrlValidator } from '#validators/url'
import QRCode from 'qrcode'
import Url from '#models/url'
import { rememberGuestLink } from '#services/guest_links'
import { getClickStats, recordClick } from '#services/click_stats'
import { listUrls, readListOptions, SORTS } from '#services/url_list'
import { isReadable, renderQrCode } from '#services/qr_code'
import { qrStyleValidator } from '#validators/qr_code'
import { isHumanVisit } from '../utils/is_human_visit.js'

// 512 px : assez grand pour être téléchargé et imprimé
const QR_OPTIONS = { width: 512, margin: 2 }

const LINKS_PER_PAGE = 10

// Sinon le propriétaire pourrait contourner le blocage
const BLOCKED_MESSAGE = 'Ce lien a été bloqué par un administrateur'

export default class UrlsController {
  // Accessible sans compte : le lien n'a alors pas de propriétaire
  async store({ request, response, auth, session }: HttpContext) {
    const {
      originalUrl,
      shortUrl: custumShortCode,
      isQr,
    } = await request.validateUsing(createUrlValidator)
    const user = auth.user

    let shortCode: string
    if (custumShortCode) {
      const existingCode = await Url.findBy('shortUrl', custumShortCode)
      if (existingCode) {
        return response.badRequest({ message: 'Ce code court est déjà utilisé' })
      } else {
        shortCode = custumShortCode
      }
    } else {
      // On génère un nouveau code tant que celui-ci est déjà pris
      do {
        shortCode = generateShortCode(6)
      } while (await Url.findBy('shortUrl', shortCode))
    }

    const shortUrl = appUrl(shortCode)
    const qrCode = await QRCode.toDataURL(qrUrl(shortCode), QR_OPTIONS)
    const url = await Url.create({
      shortUrl: shortCode,
      originalUrl,
      isQr: isQr ?? false,
      userId: user?.id ?? null,
    })
    if (!user) {
      rememberGuestLink(session, url)
    }
    return response.json({ shortUrl, label: shortLabel(shortCode), qrCode })
  }

  // la fonction va rediriger vers le vrai url

  async redirect(ctx: HttpContext) {
    const url = await this.findOpenUrl(ctx)
    if (!url) {
      return
    }
    if (url.password) {
      return ctx.view.render('pages/link_password')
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
        response.status(status).send(await view.render('pages/link_password', { error }))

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
      response.notFound({ message: '404' })
      return null
    }
    if (url.blockedAt) {
      const page = await view.render('pages/link_unavailable', {
        heading: 'Ce lien a été désactivé',
        message: "Il a été bloqué par l'équipe de Barthely, car il pouvait être dangereux.",
      })
      response.status(410).send(page)
      return null
    }
    if (url.isExpired) {
      const page = await view.render('pages/link_unavailable', {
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
      const isScan = 'qr' in request.qs()
      await recordClick(url.id, isScan).catch((err) => logger.error({ err }, 'Visite non comptée'))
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
    if (url.blockedAt) {
      return response.forbidden({ message: BLOCKED_MESSAGE })
    }
    const {
      originalUrl: newOriginalUlr,
      shortUrl: newShortCode,
      expiresOn,
      password,
    } = await request.validateUsing(updateUrlValidator)

    if (newOriginalUlr) {
      url.originalUrl = newOriginalUlr
    }

    if (expiresOn !== undefined) {
      url.expiresOn = expiresOn
    }

    if (password !== undefined) {
      url.password = password ? await hash.make(password) : null
    }

    if (newShortCode && newShortCode !== url.shortUrl) {
      const existingCode = await Url.findBy('shortUrl', newShortCode)
      if (existingCode) {
        return response.badRequest({ message: 'Ce code court est déjà utilisé' })
      }
      url.shortUrl = newShortCode
    }

    await url.save()
    return response.json(url)
  }

  // Change les couleurs et le logo du QR code

  async updateQr({ params, request, response, auth }: HttpContext) {
    const url = await Url.find(params.id)
    if (!url) {
      return response.notFound({ message: '404' })
    }
    if (url.userId !== auth.user!.id) {
      return response.forbidden({ message: 'Ce lien ne vous appartient pas' })
    }

    const { color, background, logo } = await request.validateUsing(qrStyleValidator)
    if (!isReadable(color, background)) {
      return response.unprocessableEntity({
        message:
          'Le QR code serait difficile à lire : choisis un code plus foncé sur un fond clair',
      })
    }

    await url.merge({ qrColor: color, qrBackground: background, qrLogo: logo }).save()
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

    if (url.blockedAt) {
      return response.forbidden({ message: BLOCKED_MESSAGE })
    }
    await url.delete()
    return response.json('Lien supprimé avec succès')
  }

  // Fonction qui va permettrer d'afficher le vue dans gotoList

  async goToUrl({ request, view, auth }: HttpContext) {
    const user = auth.user!
    const options = readListOptions(request)
    const { urls, pagination } = await listUrls(Url.query().where('userId', user.id), options, {
      path: '/goToUrl',
      perPage: LINKS_PER_PAGE,
    })
    const stats = await getClickStats(urls.map((url) => url.id))

    const urlsWithQrCode = urls.map((url) => {
      const shortUrl = appUrl(url.shortUrl)
      return {
        id: url.id,
        originalUrl: url.originalUrl,
        shortUrl: url.shortUrl,
        fullShortUrl: shortUrl,
        label: shortLabel(url.shortUrl),
        blocked: url.blockedAt !== null,
        isProtected: url.password !== null,
        isExpired: url.isExpired,
        expiresOn: url.expiresOn?.toISODate() ?? '',
        expiresLabel: url.expiresOn?.setLocale('fr').toFormat('d LLL yyyy'),
        qrCode: renderQrCode(qrUrl(url.shortUrl), {
          color: url.qrColor,
          background: url.qrBackground,
          logo: url.qrLogo,
        }),
        stats: stats.get(url.id),
      }
    })

    return view.render('pages/go_to_url', {
      urls: urlsWithQrCode,
      user,
      pagination,
      sorts: SORTS,
      ...options,
    })
  }

  // Controlleur pour la route d'admin
  async adminIndex({ response }: HttpContext) {
    const allLink = await Url.all()
    return response.json({ allLink })
  }
}
