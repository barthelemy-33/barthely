import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { googleEnabled } from '../utils/google_enabled.js'

// Sans identifiants Google dans .env, les routes Google renvoient à la connexion
export default class GoogleEnabledMiddleware {
  async handle({ response, session }: HttpContext, next: NextFn) {
    if (!googleEnabled) {
      session.flash('googleError', "La connexion avec Google n'est pas disponible")
      return response.redirect('/login')
    }
    return next()
  }
}
