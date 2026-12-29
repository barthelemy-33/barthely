import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { appUrl, isOldHostname } from '../utils/app_url.js'

// Après un changement de domaine, les pages de l'ancienne adresse mènent à la nouvelle.
// Les liens courts déjà partagés ou imprimés s'ouvrent directement, sans détour.
export default class OldAddressMiddleware {
  async handle({ request, response, route }: HttpContext, next: NextFn) {
    const pattern = route!.pattern
    const isPage = ['GET', 'HEAD'].includes(request.method())
    const staysHere =
      pattern === '/:code' || pattern === '/health' || pattern.startsWith('/api/v1/')

    if (isPage && !staysHere && isOldHostname(request.hostname())) {
      // 302 et non 301 : un navigateur retient un 301, même si on change encore de domaine
      return response.redirect(appUrl(request.url(true).slice(1)))
    }
    return next()
  }
}
