import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

// Un autre site reçoit au plus notre nom de domaine, jamais l'adresse complète de la page
export default class ReferrerPolicyMiddleware {
  async handle({ response }: HttpContext, next: NextFn) {
    response.header('Referrer-Policy', 'strict-origin-when-cross-origin')
    return next()
  }
}
