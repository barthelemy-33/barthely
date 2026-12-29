import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { isLoginActive, LOGIN_KEY } from '#services/logins'

// Oublie une session dont la connexion a été supprimée (déconnexion, mot de passe changé)
export default class ActiveLoginMiddleware {
  async handle({ auth, session }: HttpContext, next: NextFn) {
    const key = auth.use('web').sessionKeyName
    const userId = session.get(key)
    if (userId) {
      const id = session.get(LOGIN_KEY)
      if (!id || !(await isLoginActive(id, userId))) {
        session.forget(key)
        session.forget(LOGIN_KEY)
      }
    }
    return next()
  }
}
